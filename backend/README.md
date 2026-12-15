# SAKHARKAR VISION CARE — Flask Backend & MongoDB Setup (Windows)

Modular Flask + PyMongo REST API serving authentication, product catalog, customer account management, wishlist, cart pricing, order placement, and admin security endpoints.

## Prerequisites

1. **Python 3.11+** (do not assume Python is pre-installed — verify or install from [python.org](https://www.python.org/downloads/windows/) and tick *"Add python.exe to PATH"*):
   ```powershell
   python --version
   ```
2. **MongoDB Atlas Cluster** (free M0 cluster works cleanly) with database user credentials and IP access list configured.

---

## 1. Create & Activate Python Virtual Environment (`backend/`)

```powershell
cd "c:\Users\gentl\OneDrive\Desktop\Vision Care\backend"
python -m venv venv
.\venv\Scripts\Activate.ps1
```

If PowerShell script execution blocks `Activate.ps1`, run in that shell session first:

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process
.\venv\Scripts\Activate.ps1
```

## 2. Install Backend Dependencies

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

## 3. Configure Environment Variables

Copy the template and replace every placeholder with real values (never commit `.env`):

```powershell
Copy-Item .env.example .env
```

Edit `backend/.env`:
- `MONGODB_URI`: your `mongodb+srv://...` connection string from MongoDB Atlas
- `MONGODB_DATABASE`: e.g. `sakharkar_vision_care`
- `SECRET_KEY`: cryptographically strong random string (64+ characters)
- `JWT_SECRET_KEY`: distinct cryptographically strong random string (64+ characters)
- `FRONTEND_ORIGIN`: `http://127.0.0.1:5173` (or `http://localhost:5173` / comma-separated origins)
- `MONGODB_TLS_CA_FILE`: optional explicit CA bundle path override (defaults automatically to `certifi.where()` for TLS/SRV Atlas connections)
- `ALLOW_HTTP_IMAGE_URLS`: optional (`true` in development only; HTTP product image URLs are blocked in production)
- `MAX_IMAGE_DATA_URL_BYTES`: maximum decoded bytes for base64 raster data URLs (`524288` default)
- `MAX_PRODUCT_IMAGES`: maximum images per product (`8` default)
- `RATELIMIT_ENABLED`: `true` (rate limits `/api/auth/{login,register,forgot-password,reset-password,refresh}`)
- `RATELIMIT_STORAGE_URI`: `memory://` in local development/testing; **in production (`FLASK_ENV=production`), configure a distributed backend (`redis://`, `rediss://`, `redis+unix://`, `valkey://`); production never silently falls back to in-memory storage and fails closed with HTTP `503` if Redis is unreachable**
- `RATELIMIT_REDIS_SOCKET_TIMEOUT`: Redis socket connect/read timeout in seconds (`2.0` default)
- `STOCK_RESTORATION_LEASE_SECONDS`: Crash-recovery lease timeout in seconds for standalone non-transaction order cancellation recovery (`30` default)
- `TRUST_PROXY_COUNT`: `0` default (number of trusted reverse-proxy hops for `ProxyFix`; untrusted `X-Forwarded-For` headers are never trusted directly)
- `AUTH_LOGIN_LIMIT`, `AUTH_REGISTER_LIMIT`, `AUTH_FORGOT_PASSWORD_LIMIT`, `AUTH_RESET_PASSWORD_LIMIT`, `AUTH_REFRESH_LIMIT`: per-route rate limit expressions (e.g. `10 per minute`)

Also configure the frontend URL in `frontend/`:

```powershell
cd ..\frontend
Copy-Item .env.example .env
```

Set `VITE_API_BASE_URL=http://127.0.0.1:5000` inside `frontend/.env`.

## 4. Bootstrap First Admin & Seed Catalog (Optional)

In `backend/` with `venv` active:

```powershell
# Interactive prompt (never hardcodes default admin passwords)
python scripts\create_admin.py

# Seed starter eyeglasses and sunglasses products idempotently
python scripts\seed_products.py
```

## 5. Run Backend Automated Tests (`mongomock` isolated test DB)

Tests use an isolated in-memory `mongomock` test database (`sakharkar_vision_care_test`) and never modify production data:

```powershell
pytest -v
```

## 6. Start Flask Backend & React Frontend

Terminal 1 (`backend/` with `venv` active):

```powershell
python run.py
```

Terminal 2 (`frontend/`):

```powershell
npm install
npm run dev
```

Verify API health at `http://127.0.0.1:5000/api/health`.
