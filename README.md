# Midnight Monk — Full-Stack Website & Admin Portal

Production-ready customer ordering website and secure role-based Admin Portal for **Midnight Monk**, a hyperlocal late-night food delivery business operating from **10 PM – 6 AM**.

---

## Architecture Overview

- **Frontend (`/src`)**: React 19 + Vite + React Router (`/` public storefront + `/admin/*` protected Admin Portal).
- **Backend (`/backend`)**: Python 3 + Flask + PyMongo + bcrypt + PyJWT (HttpOnly `SameSite=Lax` cookie sessions, sliding-window auth rate limiting, Pillow image upload validation, server-side RBAC).
- **Database (`midnight_monk_v2`)**: Dedicated MongoDB database with 10 indexed collections:
  `admin_users`, `kitchens`, `categories`, `menu_items`, `orders`, `order_items`, `delivery_partners`, `business_settings`, `order_status_history`, `audit_logs`.

---

## Local Setup & Run Instructions

### 1. Prerequisites

- Node.js 18+ and npm
- Python 3.11+
- Local or Atlas MongoDB instance running

### 2. Backend Setup

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and set:
- `MONGODB_URI` & `MONGODB_DB_NAME=midnight_monk_v2` (do **not** use legacy `midnight_monk`)
- `JWT_SECRET` (generate 64+ random hex chars, e.g. `python3 -c 'import secrets; print(secrets.token_hex(32))'`)
- `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` for initial Master Admin creation

Seed the Master Admin and optional sample catalog:

```bash
.venv/bin/python seed.py --with-sample-catalog
```

Start the Flask API server (default port `5001`):

```bash
.venv/bin/python app.py
```

### 3. Frontend Setup

From the project root:

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` for the public website and `http://localhost:5173/admin` for the Admin Portal.

---

## Admin Roles & Setup

1. **Master Admin**: Created via `backend/seed.py` from environment variables. Has full access to Dashboard, Orders, Menu & Bulk Pricing, Categories, Kitchens, Delivery Partners, Business Settings, Users & Permissions, and Audit Logs.
2. **Kitchen Admin**: Created by Master Admin inside `/admin/users` and assigned to a specific kitchen. Scoped strictly to their kitchen's open/pause status, menu items, and orders.
3. **Delivery Partner**: Created by Master Admin inside `/admin/users`. Scoped strictly to assigned deliveries and updating `Out for Delivery` / `Delivered` statuses.

---

## Production Build

```bash
npm run build
npm run preview
```

> Do not deploy until business settings (`whatsappNumber`, confirmed kitchens, and real menu items) are configured inside `/admin`.
