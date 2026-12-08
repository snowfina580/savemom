# AdminPro

AdminPro is a responsive user and access management portal built with React/Vite, FastAPI, and MongoDB Atlas. MongoDB Compass is an optional desktop client for viewing and managing the same Atlas cluster. It includes JWT authentication, Argon2 password hashing, role-based authorization, audit history, and a Vercel deployment setup.

## What is included

- Registration and sign-in; new public registrations always receive the `User` role.
- Short-lived JWT access tokens and one-time rotating refresh tokens. Refresh tokens are stored as hashes in MongoDB and sent to the browser only in an HttpOnly cookie.
- Built-in `Super Admin`, `Admin`, and `User` roles with server-checked permissions.
- User search, status filtering, account creation/editing, role assignment, and deactivation.
- Custom roles and permission catalogue management.
- Dashboard counts, user distribution, recent activity, audit history, and personal profile.
- Request validation, Argon2 password hashing, login/registration/refresh rate limits, CORS allowlisting, and audit records.

## Requirements

- Node.js 18 or newer and npm.
- Python 3.10 or newer.
- A MongoDB Atlas cluster and database user.
- MongoDB Compass (optional) to view/manage the Atlas cluster.

## 1. Prepare MongoDB Atlas and Compass

1. Create a MongoDB Atlas project and cluster.
2. Create a database user with a strong password. This is separate from your Atlas website login.
3. In Atlas Network Access, allow your development IP address. For production, configure access supported by your hosting setup; avoid leaving the cluster open to every IP longer than needed.
4. Copy the cluster connection string from Atlas. Replace the username and password placeholders; URL-encode special characters in either value when necessary.
5. Optionally install [MongoDB Compass](https://www.mongodb.com/products/tools/compass). Choose **Add new connection**, paste the Atlas connection string, then connect.

The backend uses the Atlas URI from its environment configuration. It creates the database, indexes, and built-in roles and permissions on startup. Keep the connection string private.

## 2. Configure and run the backend (Windows PowerShell)

From the project root:

```powershell
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` and set:

- `MONGODB_URI`: your MongoDB Atlas cluster URI.
- `MONGODB_DATABASE`: database name, for example `adminpro`.
- `JWT_SECRET`: a private random value of at least 32 characters.
- `FRONTEND_ORIGINS`: `http://localhost:5173` for local development.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: set both to create the initial Super Admin on first startup. Use a unique password with at least 12 characters. If both are blank, no bootstrap account is created; public registration creates User accounts only.

Then start the API:

```powershell
Set-Location backend
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

If PowerShell blocks activation, use `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` and `.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload` instead. The API health check is at `http://localhost:8000/api/health`; interactive API documentation is at `http://localhost:8000/docs`.

## 3. Configure and run the frontend

Open another PowerShell terminal from the project root:

```powershell
Copy-Item frontend\.env.example frontend\.env
Set-Location frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The browser talks to `http://localhost:8000/api` by default. Change `VITE_API_URL` in `frontend\.env` if the API runs elsewhere.

Sign in using the configured bootstrap Super Admin. If you did not configure one, register a User account and add the bootstrap environment values before restarting to create a Super Admin. Existing accounts are not silently promoted or have their passwords reset at startup.

## 4. Run checks

With the backend virtual environment active:

```powershell
Set-Location backend
python -m unittest discover -s tests
```

For the frontend production build:

```powershell
Set-Location frontend
npm run build
```

## 5. Deploy to Vercel

Deploy the backend and frontend as **two Vercel projects** from this repository:

### Backend project

1. Import the repository and set **Root Directory** to `backend`.
2. Vercel uses `backend/vercel.json` and `backend/api/index.py` to serve the FastAPI application.
3. Add `MONGODB_URI`, `MONGODB_DATABASE`, `JWT_SECRET`, `JWT_ALGORITHM`, `ACCESS_TOKEN_MINUTES`, `REFRESH_TOKEN_DAYS`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the Vercel project environment settings. Use a different strong JWT secret and bootstrap password for production.
4. Set `FRONTEND_ORIGINS` to the exact deployed frontend origin, without a trailing slash (for example `https://adminpro.example.com`).
5. Redeploy after setting environment variables. Verify `/api/health` and `/docs`.

### Frontend project

1. Import the same repository as a separate Vercel project and set **Root Directory** to `frontend`.
2. Set `VITE_API_URL` to the deployed backend URL followed by `/api`, for example `https://adminpro-api.vercel.app/api`.
3. Deploy. Add the final frontend origin to the backend's `FRONTEND_ORIGINS` and redeploy the backend if the domain changes.

The API uses credentialed CORS only for the configured frontend origins. In production, the refresh cookie is Secure, HttpOnly, SameSite=None, and restricted to `/api/auth`; refresh/logout requests also validate the `Origin` header.

**Production database note:** Configure `MONGODB_URI` in Vercel to the Atlas cluster URI, and make sure Atlas Network Access permits connections from your deployment setup. Compass connects separately to the same Atlas cluster for inspection; it is a database client, not the database server.

## Security and operations notes

- Keep `.env` files, Atlas credentials, and production secrets out of source control. Rotate credentials if they are ever exposed.
- The Super Admin role is checked server-side and always has all built-in permissions. Only a Super Admin can assign it to another account. The built-in role keys cannot be edited or reused.
- Deactivation revokes that account's refresh tokens. Refresh tokens are rotated on use and only their SHA-256 digests are stored.
- Account access in the browser is permission-gated for usability; backend permission checks are authoritative.
- SlowAPI applies per-process rate limits. Serverless deployments may run multiple instances, so use an edge/gateway-level distributed limit if a strict global rate limit is required.
- Audit logs contain actor/action/target metadata, not passwords or raw tokens.

## Project layout

```text
adminpro/
  frontend/
    src/
      components/
      pages/
      services/
      App.jsx
      main.jsx
  backend/
    app/
      main.py
      database.py
      security.py
      routes/
      models/
      services/
    api/index.py
    requirements.txt
  .env.example
```
