# LuckySeva — Authentication & Security Documentation

---

## 1. Security Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT                                        │
│  Phone + OTP or admin identifier + password                        │
│                                                                    │
│  ◄──────────────────────────────────── JWT (20-minute TTL)            │
│                                                                    │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      FastAPI BACKEND                                │
│                                                                      │
│  POST /auth/verify-otp ──────► OTP or admin password check │
│                                 │                                   │
│                                 ▼                                   │
│                            JWT Minting                              │
│                            (PyJWT HS256)                            │
│                            20-minute expiry                            │
│                                                                      │
│  Request with JWT ──────────► Token Verification                    │
│                                 │                                   │
│                                 ▼                                   │
│                           Role Guard                                │
│                     (require_customer/provider/admin)               │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    SUPABASE (Service Role)                          │
│                                                                      │
│  ALL queries bypass RLS ───────────────────────────────────────────►│
│                                                                      │
│  Note: RLS is USING(true) — backend is the REAL access control      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 2. Authentication Flows

### 2.1 Customer & Provider Authentication

**Step 1. Request an OTP**

FastAPI generates a six-digit code for the phone and role. In login mode, the
phone must already be registered for that role. The response's `sent: true`
indicates code generation. The backend has no outbound SMS integration.

```http
POST /auth/request-otp
Content-Type: application/json

{
  "phone": "9876543210",
  "role": "customer",
  "mode": "signup"
}
```

**Response:**
```json
{
  "sent": true,
  "role": "customer",
  "expires_in": 300,
  "resend_after": 30
}
```

In local development, `OTP_DEBUG=true` adds the following field to the response.
`OTP_BYPASS=true` skips the issued-code check for well-formed codes. Keep both
flags disabled in deployed environments.
```json
{
  "debug_code": "123456"
}
```

**Step 2. Verify the OTP**

The backend consumes a matching unused code before looking up or creating the
account. Signup can create a missing account. Login requires an existing one.

```http
POST /auth/verify-otp
Content-Type: application/json

{
  "phone": "9876543210",
  "code": "123456",
  "role": "customer",
  "mode": "signup"
}
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "role": "customer",
  "profile": {
    "phone": "9876543210",
    "name": "John",
    "email": "",
    "location": "",
    "role": "customer"
  }
}
```

**Token contains:**
```json
{
  "sub": "9876543210",
  "phone": "9876543210",
  "role": "customer",
  "iat": 1735688400,
  "exp": 1735689600
}
```

### 2.2 Provider Authentication

Same flow with `role: "provider"`.

**Response:**
```json
{
  "access_token": "eyJ...",
  "role": "provider",
  "professional_id": "uuid-of-professional"
}
```

**Token contains:**
```json
{
  "sub": "9876543210",
  "phone": "9876543210",
  "role": "provider",
  "professional_id": "uuid",
  "iat": 1735688400,
  "exp": 1735689600
}
```

### 2.3 Admin Authentication

The admin login sends the configured `admin_email` as `phone`, or `admin` if
no email is configured. The `code` field carries the current password. FastAPI
uses the service-role-only `verify_admin_login` database function. The
database stores a salted bcrypt hash of the password's SHA-256 digest in
`luckyseva_private.admin_credential`.

Initialize the password using the [admin credential setup](ADMIN_PASSWORD_CUTOVER.md).
`POST /admin/password` requires an admin JWT and the current password. New
passwords must be 12 to 1024 characters. Existing sessions keep their original
expiry after a password change.

**Request:**
```http
POST /auth/verify-otp
Content-Type: application/json

{
  "phone": "admin",
  "code": "<current admin password>",
  "role": "admin"
}
```

**Response:**
```json
{
  "access_token": "eyJ...",
  "role": "admin"
}
```

---

## 3. JWT Implementation

### 3.1 Token Structure

**Library:** `PyJWT` with HS256 algorithm

**Claims:**
```python
{
  "sub": phone_or_admin_id,      # Subject (identity)
  "phone": phone_or_admin_id,    # Same identity as sub
  "role": "customer|provider|admin",
  "professional_id": "uuid",     # Only for provider role
  "iat": issued_at_timestamp,
  "exp": expiration_timestamp    # 20 minutes from issue
}
```

### 3.2 Token Signing

**File:** `backend/app/security.py`

```python
from .security import sign_token, verify_token

# Signing
token = sign_token(phone="9876543210", role="customer")
token = sign_token(phone="9876543210", role="provider", professional_id="uuid")
token = sign_token(phone="admin", role="admin")

# Verification
claims = verify_token(token)  # Returns dict or raises
```

### 3.3 Token Configuration

| Setting | Value | Location |
|---------|-------|----------|
| Algorithm | HS256 | `security.py` |
| TTL | 20 minutes (1,200 seconds) | `security.py` |
| Secret | `SUPABASE_JWT_SECRET` | Backend environment |

The frontend stores the raw JWT in `localStorage` and sends it in the
`Authorization: Bearer <token>` header. On startup it calls `GET /auth/me`.
An API `401` clears the token and resets the UI. The backend rejects legacy
tokens without `iat`. There is no refresh or server-side revocation endpoint.

---

## 4. Authorization Guards

### 4.1 Dependencies

**File:** `backend/app/dependencies.py`

```python
from .dependencies import require_customer, require_provider, require_admin

# Usage in router
router = APIRouter(dependencies=[Depends(require_customer)])

# Or per-route
@router.get("/profile", dependencies=[Depends(require_customer)])
def profile(claims: dict = Depends(require_customer)):
    phone = claims["phone"]
    ...
```

### 4.2 Guard Implementation

```python
def require_customer(claims: dict = Depends(get_claims)) -> dict:
    if claims.get("role") != "customer":
        raise ApiError(403, "Customer token required")
    return claims

def require_provider(claims: dict = Depends(get_claims)) -> dict:
    if claims.get("role") != "provider":
        raise ApiError(403, "Provider token required")
    return claims

def require_admin(claims: dict = Depends(get_claims)) -> dict:
    if claims.get("role") != "admin":
        raise ApiError(403, "Admin token required")
    return claims
```

### 4.3 Access Control Matrix

| Endpoint Prefix | Required Role |
|----------------|---------------|
| `/auth/*` | None (except `/auth/me` needs valid token) |
| `/catalog/*` | None (public) |
| `/customer/*` | `customer` |
| `/provider/*` | `provider` |
| `/admin/*` | `admin` |
| `/payments/webhook` | None (HMAC verified) |

---

## 5. Data Access Control

### 5.1 The Service Role Pattern

**All backend queries use the Supabase service role key**, which bypasses RLS entirely.

```python
# backend/app/db.py
from supabase import create_client

@lru_cache
def get_client():
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

db = get_client()  # Service role client
```

### 5.2 Application-Level Access Control

Since RLS is wide-open (`USING (true)`), **every route handler must enforce its own access control**.

```python
# Example: Customer can only see their own bookings
@router.get("/bookings")
def bookings(claims: dict = Depends(require_customer)):
    phone = claims["phone"]  # Extract from token, NOT from request
    res = client.table("bookings").select("*").eq("customer_phone", phone).execute()
    return res.data or []
```

**The `customer_phone` filter is the ONLY access boundary for customer data.**

### 5.3 Known Authorization Gaps

See [Agent Context](REFERENCE/brain.md) for access rules and known gaps. The provider
booking detail handler allows the assigned provider or a provider eligible for the
request and returns 404 for everyone else.

1. `DELETE /admin/professionals/{id}` — No existence check before delete.
2. `DELETE /customer/favourites/{id}` — No existence check.
3. `POST /admin/settings` — No audit log entry (unlike other admin mutations).

---

## 6. API Security

### 6.1 CORS Configuration

**File:** `backend/app/main.py`

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.cors_origin_list(),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

`CORS_ORIGINS` accepts a comma-separated allowlist. An unset value defaults to
`*`. The middleware does not enable credentialed cross-origin requests.

### 6.2 Input Validation

**No Pydantic.** Hand-rolled validation:

```python
def clean_phone(raw) -> str | None:
    if not isinstance(raw, str):
        return None
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    return digits if len(digits) == 10 else None

# Usage
phone = clean_phone(body.get("phone"))
if not phone:
    raise ApiError(400, "Invalid phone number (10 digits required)")
```

### 6.3 Rate Limiting

By default, a code expires after five minutes and allows five incorrect
attempts. The 30-second resend cooldown applies while the issuing process still
holds an unconsumed code for the same phone and role. Successful verification
consumes the code, so a new code can be requested immediately. The issuing
process stores a salted PBKDF2-HMAC-SHA256 hash. A code can only be verified by
that process and is lost on restart.

Admin password verification uses a database-backed budget of ten attempts per
minute shared by API workers for each network ASGI observes. FastAPI derives
the network from the ASGI client address (individual IPv4 address or IPv6 /64).
Behind a reverse proxy, clients can share the proxy's budget unless the ASGI
server resolves client addresses through a trusted proxy chain. Follow the
[cutover verification](ADMIN_PASSWORD_CUTOVER.md#admin-password-cutover) to check
that two independent networks receive separate budgets.

---

## 7. Security Considerations & Known Gaps

### 7.1 Critical Gaps

| Issue | Severity | Description |
|-------|----------|-------------|
| OTP delivery | **HIGH** | The backend generates and verifies codes. It has no SMS delivery integration. |
| JWT no revocation | **MEDIUM** | Access tokens stay valid until their 20-minute expiry. Logout has no server-side revocation. |
| Default CORS policy | **MEDIUM** | The default allows all origins. Configure `CORS_ORIGINS` for each deployed frontend and client origin. |

### 7.2 Data Isolation Issues

| Issue | Severity | Description |
|-------|----------|-------------|
| RLS not enforced | **INFO** | RLS is `USING(true)` on all tables. Service role bypasses RLS. Backend filters are the real security. |

### 7.3 Recommendations for Production

1. **Integrate SMS Provider:** Connect outbound SMS delivery to the OTP flow.
2. **Rotate historical admin credentials:** Follow [admin password cutover](ADMIN_PASSWORD_CUTOVER.md).
3. **Add General API Rate Limiting:** Use FastAPI middleware or an API gateway.
4. **Implement Token Revocation:** Store revoked tokens in Redis/Supabase.
5. **Narrow CORS:** Set specific origins instead of `*`.
6. **Add Audit Logging:** Expand `audit_logs` coverage to all admin mutations.

---

## 8. Secrets Management

### 8.1 Required Secrets

| Secret | Used By | Purpose |
|--------|---------|---------|
| `SUPABASE_SERVICE_ROLE_KEY` | Backend | Database access (bypasses RLS) |
| `SUPABASE_JWT_SECRET` | Backend | JWT signing/verification |
| `SUPABASE_URL` | Backend | Supabase project URL |
| `GITHUB_WEBHOOK_SECRET` | PR Review Bot | HMAC signature verification |
| `GITHUB_APP_PRIVATE_KEY` | PR Review Bot | GitHub App authentication |
| `GITHUB_APP_ID` | PR Review Bot | GitHub App identifier |

### 8.2 Frontend Environment Variables

| Variable | Public? | Purpose |
|----------|---------|---------|
| `VITE_SUPABASE_ANON_KEY` | Yes | Public read access |
| `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `VITE_API_URL` | Yes | Backend API URL |
| `VITE_APP_ROLE` | Yes (build-time) | `customer\|provider\|admin` |

**Note:** `VITE_` vars are bundled at build time and visible in client code. Never put secrets here.

---

## 9. Payment Security

### 9.1 Razorpay Integration

Payment verification uses **HMAC-SHA256** of the raw webhook body:

```python
# backend/app/payments.py
import hmac
import hashlib

def verify_razorpay_signature(body: bytes, signature: str, secret: str) -> bool:
    expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)
```

### 9.2 Payment Flow

```
1. Customer initiates payment → Frontend calls payment gateway
2. Gateway redirects to success/failure → Frontend updates UI
3. Gateway sends webhook → Backend verifies HMAC → Updates payment_status
```

### 9.3 Cash Payments

Cash payments are recorded client-side via `PUT /customer/bookings/{id}/payment` without gateway verification. This is a **known limitation**.

---

## 10. Push Notification Security

FCM tokens are stored per user and used for push notifications. Tokens are **not verified** before storage.

```python
# No validation - any string >= 20 chars is accepted
token = body.get("token")
if not isinstance(token, str) or len(token.strip()) < 20:
    raise ApiError(400, "A valid push token is required")
```

**Recommendation:** Validate token format per platform (FCM token structure).

---

## 11. Compliance Notes

- **No PII encryption at rest:** Database stores plain text phone numbers, emails.
- **No data retention policy:** Historical data retained indefinitely.
- **No GDPR/CCPA features:** No data export, deletion rights for users.
- **Admin actions partially audited:** Only 4 automatic write sites in `audit_logs`.

---

## 12. Security Checklist for Production

Before going live with real users:

- [ ] Integrate SMS delivery for phone OTP
- [x] Store a salted bcrypt hash of the admin password's SHA-256 digest
- [x] Issue 20-minute JWTs
- [ ] Implement server-side JWT revocation
- [ ] Narrow CORS to specific domains
- [ ] Add general API rate limiting
- [ ] Enable database-level encryption (Supabase provides at rest)
- [ ] Set up database backup schedule
- [ ] Configure Supabase row-level security properly
- [ ] Add SSL pinning for API calls
- [ ] Implement proper logging & monitoring
- [ ] Set up security headers (CSP, HSTS, etc.)
