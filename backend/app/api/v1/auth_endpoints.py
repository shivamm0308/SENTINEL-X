import hashlib
import logging
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import get_db
from app.models.entities import PasswordResetToken, User
from app.schemas.all_schemas import (
    ForgotPasswordRequest,
    GoogleTokenRequest,
    ResetPasswordConfirmRequest,
    ResetPasswordVerifyRequest,
    Token,
    UserCreate,
    UserOut,
)
from app.security.audit_chain import log_audit_event
from app.security.auth import (
    create_access_token,
    get_current_user,
    get_password_hash,
    verify_password,
)
from app.security.google_oauth import (
    build_google_authorize_url,
    create_oauth_state_token,
    exchange_code_for_tokens,
    is_google_oauth_configured,
    verify_google_id_token,
    verify_oauth_state_token,
)
from app.services.email_service import send_password_reset_email

logger = logging.getLogger(__name__)
router = APIRouter()


def _hash_reset_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _utc_now_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _generate_unique_username(db: Session, email: str) -> str:
    prefix = email.split("@")[0].lower()
    base = re.sub(r"[^a-z0-9._-]", "", prefix)[:30] or "operator"
    candidate = base
    while db.query(User).filter(User.username == candidate).first() is not None:
        candidate = f"{base[:24]}_{secrets.token_hex(3)}"
    return candidate


def _upsert_google_user(db: Session, claims: dict) -> tuple[User, bool]:
    sub = str(claims["sub"])
    email = str(claims["email"]).strip().lower()
    full_name = claims.get("name")

    user = db.query(User).filter(User.google_sub == sub).first()
    is_new = False

    if not user:
        user = db.query(User).filter(User.email == email).first()
        if user:
            # Link existing local account to verified Google identity
            user.google_sub = sub
            if not user.full_name and full_name:
                user.full_name = full_name
        else:
            is_new = True
            username = _generate_unique_username(db, email)
            user = User(
                email=email,
                username=username,
                full_name=full_name,
                hashed_password=get_password_hash(secrets.token_urlsafe(32)),
                role="analyst",
                auth_provider="google",
                google_sub=sub,
                is_active=True,
            )
            db.add(user)
            db.flush()

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled")

    user.last_login = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)
    return user, is_new


@router.post("/register", response_model=UserOut)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    normalized_email = user_in.email.strip().lower()
    existing = db.query(User).filter(
        (User.email == normalized_email) | (User.username == user_in.username)
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this email or username already exists",
        )

    # Protect against unauthorized admin registration
    role = user_in.role if user_in.role in ["analyst", "admin"] else "analyst"
    if db.query(User).count() == 0:
        role = "admin"

    user = User(
        email=normalized_email,
        username=user_in.username,
        full_name=user_in.full_name,
        hashed_password=get_password_hash(user_in.password),
        role=role,
        auth_provider="local",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log_audit_event(
        db=db,
        action="USER_REGISTER",
        resource_type="USER",
        username=user.username,
        user_id=user.id,
        resource_id=user.id,
        details={"email": user.email, "role": user.role},
    )
    return user


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(status_code=400, detail="Account is disabled")

    user.last_login = datetime.now(timezone.utc)
    db.commit()

    token = create_access_token(data={"sub": user.username, "role": user.role})

    log_audit_event(
        db=db,
        action="USER_LOGIN",
        resource_type="AUTH",
        username=user.username,
        user_id=user.id,
        details={"role": user.role},
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user.role,
        "username": user.username,
    }


@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/google/config")
def google_oauth_config():
    return {
        "enabled": is_google_oauth_configured(),
        "client_id_configured": bool(settings.GOOGLE_CLIENT_ID),
    }


@router.get("/google/login")
def google_login():
    if not is_google_oauth_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth 2.0 is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
        )
    state = create_oauth_state_token()
    authorize_url = build_google_authorize_url(state)
    return RedirectResponse(url=authorize_url, status_code=status.HTTP_302_FOUND)


@router.get("/google/callback")
def google_callback(
    code: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    error: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    frontend_login = f"{settings.FRONTEND_URL.rstrip('/')}/login"

    if error:
        msg = "Google sign-in was cancelled." if error == "access_denied" else f"Google OAuth error: {error}"
        return RedirectResponse(
            url=f"{frontend_login}?oauth_error={quote(msg)}",
            status_code=status.HTTP_302_FOUND,
        )

    if not state or not verify_oauth_state_token(state):
        return RedirectResponse(
            url=f"{frontend_login}?oauth_error={quote('Invalid or expired OAuth state. Please try again.')}",
            status_code=status.HTTP_302_FOUND,
        )

    if not code:
        return RedirectResponse(
            url=f"{frontend_login}?oauth_error={quote('Missing Google authorization code.')}",
            status_code=status.HTTP_302_FOUND,
        )

    try:
        token_data = exchange_code_for_tokens(code)
        id_token = token_data.get("id_token")
        if not id_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Google token response did not include an ID token",
            )
        claims = verify_google_id_token(id_token)
        user, is_new = _upsert_google_user(db, claims)
    except HTTPException as exc:
        return RedirectResponse(
            url=f"{frontend_login}?oauth_error={quote(str(exc.detail))}",
            status_code=status.HTTP_302_FOUND,
        )
    except Exception:
        logger.exception("Unexpected error during Google OAuth callback")
        return RedirectResponse(
            url=f"{frontend_login}?oauth_error={quote('Google authentication failed. Please try again.')}",
            status_code=status.HTTP_302_FOUND,
        )

    jwt_token = create_access_token(data={"sub": user.username, "role": user.role})
    log_audit_event(
        db=db,
        action="USER_GOOGLE_REGISTER" if is_new else "USER_GOOGLE_LOGIN",
        resource_type="AUTH",
        username=user.username,
        user_id=user.id,
        details={"provider": "google", "role": user.role},
    )

    callback_url = f"{settings.FRONTEND_URL.rstrip('/')}/auth/callback#token={quote(jwt_token)}"
    return RedirectResponse(url=callback_url, status_code=status.HTTP_302_FOUND)


@router.post("/google/token", response_model=Token)
def google_token_login(payload: GoogleTokenRequest, db: Session = Depends(get_db)):
    claims = verify_google_id_token(payload.id_token)
    user, is_new = _upsert_google_user(db, claims)
    jwt_token = create_access_token(data={"sub": user.username, "role": user.role})

    log_audit_event(
        db=db,
        action="USER_GOOGLE_REGISTER" if is_new else "USER_GOOGLE_LOGIN",
        resource_type="AUTH",
        username=user.username,
        user_id=user.id,
        details={"provider": "google", "role": user.role},
    )

    return {
        "access_token": jwt_token,
        "token_type": "bearer",
        "role": user.role,
        "username": user.username,
    }


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    generic_response = {
        "message": "If an account with that email exists, a password reset link has been sent."
    }

    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.is_active:
        return generic_response

    # Invalidate any previously issued unused reset tokens for this user
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used == False,  # noqa: E712
    ).update({"used": True, "used_at": _utc_now_naive()})

    raw_token = secrets.token_urlsafe(32)
    token_hash = _hash_reset_token(raw_token)
    expires_at = _utc_now_naive() + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES)

    reset_record = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=expires_at,
        used=False,
    )
    db.add(reset_record)
    db.commit()

    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={quote(raw_token)}"
    try:
        sent = send_password_reset_email(user.email, reset_url, user.username)
    except Exception:
        logger.exception("Failed to send password reset email")
        sent = False

    log_audit_event(
        db=db,
        action="PASSWORD_RESET_REQUESTED",
        resource_type="AUTH",
        username=user.username,
        user_id=user.id,
        details={"email_dispatched": sent},
    )

    return generic_response


@router.post("/reset-password/verify")
def verify_reset_token(payload: ResetPasswordVerifyRequest, db: Session = Depends(get_db)):
    if not payload.token:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token is required")

    token_hash = _hash_reset_token(payload.token)
    record = db.query(PasswordResetToken).filter(PasswordResetToken.token_hash == token_hash).first()
    now = _utc_now_naive()

    if not record or record.used or record.expires_at.replace(tzinfo=None) <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset link is invalid, expired, or has already been used.",
        )

    return {"valid": True}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordConfirmRequest, db: Session = Depends(get_db)):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passwords do not match.",
        )

    token_hash = _hash_reset_token(payload.token)
    record = db.query(PasswordResetToken).filter(PasswordResetToken.token_hash == token_hash).first()
    now = _utc_now_naive()

    if not record or record.used or record.expires_at.replace(tzinfo=None) <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset link is invalid, expired, or has already been used.",
        )

    user = db.query(User).filter(User.id == record.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Associated user account is unavailable.",
        )

    user.hashed_password = get_password_hash(payload.new_password)
    record.used = True
    record.used_at = now
    db.commit()

    log_audit_event(
        db=db,
        action="PASSWORD_RESET_COMPLETED",
        resource_type="AUTH",
        username=user.username,
        user_id=user.id,
        details={"method": "email_token"},
    )

    return {"message": "Password has been reset successfully. You can now sign in with your new password."}
