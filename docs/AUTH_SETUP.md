# SENTINEL-X Authentication Setup Guide (Google OAuth 2.0 & SMTP)

This guide covers configuring **Google Sign-In / Sign-Up (OAuth 2.0 / OpenID Connect)** and **SMTP Email Delivery (Forgot / Reset Password)** for SENTINEL-X.

> **Security Note:** Never commit `backend/.env` or real credentials to GitHub. Only `backend/.env.example` with placeholder values should be tracked in version control.

---

## 1. Google Cloud Console OAuth 2.0 Setup

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project (e.g., `SENTINEL-X`).
3. Navigate to **APIs & Services -> OAuth consent screen**:
   - Choose **External** (or **Internal** for Google Workspace).
   - Fill in **App name** (`SENTINEL-X`), **User support email**, and **Developer contact email**.
   - Add scopes: `openid`, `email`, `profile`.
   - If in **Testing** publishing status, add your test Google accounts under **Test users**.
4. Navigate to **APIs & Services -> Credentials -> Create Credentials -> OAuth client ID**:
   - **Application type**: `Web application`
   - **Name**: `SENTINEL-X Web Client`
   - **Authorized JavaScript origins**:
     - Local: `http://localhost:5173`
     - Production (example): `https://frontend-seven-black-64.vercel.app`
   - **Authorized redirect URIs**:
     - Local: `http://127.0.0.1:8000/api/v1/auth/google/callback`
     - Production (example): `https://your-backend-domain.com/api/v1/auth/google/callback`
5. Copy the generated **Client ID** and **Client Secret** into `backend/.env`:
   ```env
   FRONTEND_URL=http://localhost:5173
   BACKEND_URL=http://127.0.0.1:8000
   GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   GOOGLE_REDIRECT_URI=http://127.0.0.1:8000/api/v1/auth/google/callback
   ```

---

## 2. Email SMTP Setup (Password Reset)

SENTINEL-X sends single-use, time-limited password reset links via standard SMTP (`STARTTLS` on port `587` or `SSL` on port `465`).

### Example: Gmail with App Password
1. Enable **2-Step Verification** on your Google account.
2. Generate an **App Password** under Google Account Security settings.
3. Add the following to `backend/.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASSWORD=your-16-char-app-password
   SMTP_FROM_EMAIL=your-email@gmail.com
   SMTP_FROM_NAME=SENTINEL-X Security
   SMTP_USE_TLS=true
   PASSWORD_RESET_EXPIRE_MINUTES=30
   ```

### Other Providers (Outlook / Resend / Mailtrap / Brevo)
Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_USE_TLS` according to your provider's SMTP documentation.

---

## 3. Auth Endpoints Summary

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/v1/auth/register` | `POST` | Register a local user account |
| `/api/v1/auth/login` | `POST` | Password login returning a JWT |
| `/api/v1/auth/me` | `GET` | Return current authenticated user |
| `/api/v1/auth/google/config` | `GET` | Check whether Google OAuth is configured |
| `/api/v1/auth/google/login` | `GET` | Redirect to Google OAuth 2.0 consent screen |
| `/api/v1/auth/google/callback` | `GET` | Handle Google callback, verify ID token, issue JWT |
| `/api/v1/auth/google/token` | `POST` | Verify a Google ID token directly and issue JWT |
| `/api/v1/auth/forgot-password` | `POST` | Generate hashed single-use reset token & send email |
| `/api/v1/auth/reset-password/verify` | `POST` | Validate reset token without consuming it |
| `/api/v1/auth/reset-password` | `POST` | Reset password and mark token as used |
