import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch
from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient

from app.core.config import settings
from app.database.session import SessionLocal
from app.main import app
from app.models.entities import PasswordResetToken, User
from app.security.google_oauth import create_oauth_state_token
from app.services.email_service import send_password_reset_email

client = TestClient(app)


def _cleanup_user(email: str):
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if user:
            db.query(PasswordResetToken).filter(PasswordResetToken.user_id == user.id).delete()
            db.delete(user)
            db.commit()
    finally:
        db.close()


def test_demo_admin_login_preserved():
    res = client.post("/api/v1/auth/login", data={"username": "admin", "password": "Admin123!"})
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["role"] == "admin"


def test_register_login_and_invalid_credentials():
    suffix = secrets.token_hex(4)
    email = f"test_reg_{suffix}@example.com"
    username = f"test_reg_{suffix}"

    try:
        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "username": username,
                "full_name": "Test Operator",
                "password": "StrongPassword123!",
                "role": "analyst",
            },
        )
        assert reg_res.status_code == 200
        assert reg_res.json()["email"] == email

        # Duplicate registration rejected
        dup_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "username": username,
                "password": "StrongPassword123!",
            },
        )
        assert dup_res.status_code == 400

        # Invalid password rejected
        bad_login = client.post(
            "/api/v1/auth/login",
            data={"username": username, "password": "WrongPassword!"},
        )
        assert bad_login.status_code == 401

        # Valid login issues JWT
        ok_login = client.post(
            "/api/v1/auth/login",
            data={"username": username, "password": "StrongPassword123!"},
        )
        assert ok_login.status_code == 200
        token = ok_login.json()["access_token"]

        me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me_res.status_code == 200
        assert me_res.json()["username"] == username
    finally:
        _cleanup_user(email)


def test_google_oauth_login_and_callback_flows():
    suffix = secrets.token_hex(4)
    google_email = f"google_user_{suffix}@gmail.com"
    google_sub = f"google-sub-{suffix}"

    try:
        with (
            patch.object(settings, "GOOGLE_CLIENT_ID", "test-google-client-id"),
            patch.object(settings, "GOOGLE_CLIENT_SECRET", "test-google-client-secret"),
        ):
            # 1. Config check
            cfg = client.get("/api/v1/auth/google/config")
            assert cfg.status_code == 200
            assert cfg.json()["enabled"] is True

            # 2. Login redirect to Google
            login_res = client.get("/api/v1/auth/google/login", follow_redirects=False)
            assert login_res.status_code == 302
            loc = login_res.headers["location"]
            assert loc.startswith("https://accounts.google.com/o/oauth2/v2/auth")
            assert "test-google-client-id" in loc

            # 3. Cancelled OAuth login
            cancel_res = client.get(
                "/api/v1/auth/google/callback?error=access_denied",
                follow_redirects=False,
            )
            assert cancel_res.status_code == 302
            assert "oauth_error=" in cancel_res.headers["location"]

            # 4. Invalid state rejected
            bad_state_res = client.get(
                "/api/v1/auth/google/callback?code=abc&state=invalid-state",
                follow_redirects=False,
            )
            assert bad_state_res.status_code == 302
            assert "Invalid%20or%20expired%20OAuth%20state" in bad_state_res.headers["location"]

            # 5. Valid callback creates new user and issues JWT
            valid_state = create_oauth_state_token()
            mock_claims = {
                "sub": google_sub,
                "email": google_email,
                "email_verified": True,
                "name": "Google Test Analyst",
            }
            with (
                patch(
                    "app.api.v1.auth_endpoints.exchange_code_for_tokens",
                    return_value={"id_token": "mock.google.id_token"},
                ),
                patch(
                    "app.api.v1.auth_endpoints.verify_google_id_token",
                    return_value=mock_claims,
                ),
            ):
                cb_res = client.get(
                    f"/api/v1/auth/google/callback?code=valid-code&state={valid_state}",
                    follow_redirects=False,
                )
            assert cb_res.status_code == 302
            redirect_url = cb_res.headers["location"]
            parsed = urlparse(redirect_url)
            assert parsed.path == "/auth/callback"
            frag = parse_qs(parsed.fragment)
            assert "token" in frag
            jwt_token = frag["token"][0]

            # Verify issued JWT works against /auth/me
            me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {jwt_token}"})
            assert me_res.status_code == 200
            assert me_res.json()["email"] == google_email
            assert me_res.json()["auth_provider"] == "google"
    finally:
        _cleanup_user(google_email)


def test_smtp_email_delivery_mocked():
    with (
        patch.object(settings, "SMTP_HOST", "smtp.example.com"),
        patch.object(settings, "SMTP_PORT", 587),
        patch.object(settings, "SMTP_USER", "noreply@example.com"),
        patch.object(settings, "SMTP_PASSWORD", "app-secret"),
        patch.object(settings, "SMTP_FROM_EMAIL", "noreply@example.com"),
        patch.object(settings, "SMTP_USE_TLS", True),
        patch("app.services.email_service.smtplib.SMTP") as mock_smtp,
    ):
        instance = MagicMock()
        mock_smtp.return_value.__enter__.return_value = instance

        sent = send_password_reset_email(
            recipient_email="operator@example.com",
            reset_url="http://localhost:5173/reset-password?token=abc123",
            username="operator",
        )
        assert sent is True
        instance.starttls.assert_called_once()
        instance.login.assert_called_once_with("noreply@example.com", "app-secret")
        instance.send_message.assert_called_once()


def test_forgot_and_reset_password_valid_expired_and_reused():
    suffix = secrets.token_hex(4)
    email = f"reset_user_{suffix}@example.com"
    username = f"reset_user_{suffix}"
    captured_links = []

    def _capture_email(recipient_email: str, reset_url: str, uname: str) -> bool:
        captured_links.append(reset_url)
        return True

    try:
        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "username": username,
                "password": "InitialPassword123!",
            },
        )
        assert reg_res.status_code == 200

        # Anti-enumeration: unknown email returns same 200 response
        unknown_res = client.post(
            "/api/v1/auth/forgot-password",
            json={"email": f"nonexistent_{suffix}@example.com"},
        )
        assert unknown_res.status_code == 200

        with patch("app.api.v1.auth_endpoints.send_password_reset_email", side_effect=_capture_email):
            forgot_res = client.post("/api/v1/auth/forgot-password", json={"email": email})
        assert forgot_res.status_code == 200
        assert unknown_res.json()["message"] == forgot_res.json()["message"]
        assert len(captured_links) == 1

        raw_token = parse_qs(urlparse(captured_links[0]).query)["token"][0]

        # Verify raw token is NOT stored in DB (only SHA-256 hash)
        db = SessionLocal()
        try:
            expected_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
            record = db.query(PasswordResetToken).filter(
                PasswordResetToken.token_hash == expected_hash
            ).first()
            assert record is not None
            assert record.token_hash != raw_token
            assert record.used is False
        finally:
            db.close()

        # Verify token endpoint
        ver_res = client.post("/api/v1/auth/reset-password/verify", json={"token": raw_token})
        assert ver_res.status_code == 200
        assert ver_res.json()["valid"] is True

        # Reset password
        reset_res = client.post(
            "/api/v1/auth/reset-password",
            json={
                "token": raw_token,
                "new_password": "NewSecurePassword456!",
                "confirm_password": "NewSecurePassword456!",
            },
        )
        assert reset_res.status_code == 200

        # Old password fails, new password succeeds
        old_login = client.post(
            "/api/v1/auth/login",
            data={"username": username, "password": "InitialPassword123!"},
        )
        assert old_login.status_code == 401

        new_login = client.post(
            "/api/v1/auth/login",
            data={"username": username, "password": "NewSecurePassword456!"},
        )
        assert new_login.status_code == 200

        # Reuse of same token rejected
        reuse_res = client.post(
            "/api/v1/auth/reset-password",
            json={
                "token": raw_token,
                "new_password": "AnotherPassword789!",
                "confirm_password": "AnotherPassword789!",
            },
        )
        assert reuse_res.status_code == 400

        # Expired token rejected
        expired_raw = secrets.token_urlsafe(32)
        db = SessionLocal()
        try:
            user = db.query(User).filter(User.email == email).first()
            db.add(
                PasswordResetToken(
                    user_id=user.id,
                    token_hash=hashlib.sha256(expired_raw.encode("utf-8")).hexdigest(),
                    expires_at=datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=5),
                    used=False,
                )
            )
            db.commit()
        finally:
            db.close()

        exp_res = client.post(
            "/api/v1/auth/reset-password",
            json={
                "token": expired_raw,
                "new_password": "ExpiredTestPassword123!",
                "confirm_password": "ExpiredTestPassword123!",
            },
        )
        assert exp_res.status_code == 400
    finally:
        _cleanup_user(email)


def test_google_id_token_cryptographic_verification_and_email_error_safety():
    import base64
    import time
    import pytest
    import rsa
    from fastapi import HTTPException
    from jose import jwt as jose_jwt
    from app.security.google_oauth import verify_google_id_token

    pubkey, privkey = rsa.newkeys(2048)

    def _b64uint(n: int) -> str:
        raw = n.to_bytes((n.bit_length() + 7) // 8, "big")
        return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")

    jwk = {
        "kty": "RSA",
        "kid": "test-kid-1",
        "use": "sig",
        "alg": "RS256",
        "n": _b64uint(pubkey.n),
        "e": _b64uint(pubkey.e),
    }
    pem = privkey.save_pkcs1("PEM").decode("ascii")

    now = int(time.time())
    valid_payload = {
        "iss": "https://accounts.google.com",
        "aud": "test-client-id",
        "sub": "10987654321",
        "email": "verified.user@example.com",
        "email_verified": True,
        "iat": now,
        "exp": now + 300,
    }
    valid_token = jose_jwt.encode(valid_payload, pem, algorithm="RS256", headers={"kid": "test-kid-1"})

    with (
        patch.object(settings, "GOOGLE_CLIENT_ID", "test-client-id"),
        patch("app.security.google_oauth.fetch_google_jwks", return_value=[jwk]),
    ):
        claims = verify_google_id_token(valid_token)
        assert claims["email"] == "verified.user@example.com"

        bad_iss_token = jose_jwt.encode(
            {**valid_payload, "iss": "https://evil.example.com"},
            pem,
            algorithm="RS256",
            headers={"kid": "test-kid-1"},
        )
        with pytest.raises(HTTPException) as exc_info:
            verify_google_id_token(bad_iss_token)
        assert exc_info.value.status_code == 401

        unverified_token = jose_jwt.encode(
            {**valid_payload, "email_verified": False},
            pem,
            algorithm="RS256",
            headers={"kid": "test-kid-1"},
        )
        with pytest.raises(HTTPException) as exc_info2:
            verify_google_id_token(unverified_token)
        assert exc_info2.value.status_code == 401

    # Email delivery failure is handled safely without leaking errors
    with patch("app.api.v1.auth_endpoints.send_password_reset_email", side_effect=RuntimeError("SMTP down")):
        res = client.post("/api/v1/auth/forgot-password", json={"email": "nonexistent@example.com"})
        assert res.status_code == 200

