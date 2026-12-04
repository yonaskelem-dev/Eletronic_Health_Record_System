# Electronic Health Record System

The project includes a React/TypeScript frontend and a FastAPI backend. The legacy Java application, its CSV data, compiled artifacts, and the unused MySQL connector have been removed.

Each patient has a generated human-readable patient number (for example, `PAT-001`) and at least one doctor on their long-term care team; patients may have multiple doctors. Each visit is a separate record assigned to one treating doctor and moves through `WAITING`, `WITH_DOCTOR`, and `COMPLETED`. Doctors can be marked available or unavailable; starting and completing a visit updates their availability.

## Demo accounts

The API seeds these database-backed accounts:

- `admin` / `password`
- `username` / `password`

Passwords are stored only as salted PBKDF2 hashes.

## Run locally

### 1. Install and configure PostgreSQL

Install PostgreSQL locally (the standard PostgreSQL installer can also install pgAdmin). In pgAdmin, connect to your local server, then create a database named `ehr`.

Create local environment files from the examples. From the repository root, run:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env.local
```

Edit `backend\.env` and replace the database password and secret:

```text
DATABASE_URL=postgresql+psycopg://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/ehr
SECRET_KEY=YOUR_RANDOM_SECRET
```

Use your PostgreSQL username and password. Generate a random secret with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Keep both local `.env` files out of Git; `.gitignore` is configured to ignore them. Frontend variables prefixed with `VITE_` are included in browser code, so put only public settings such as the API URL in `frontend\.env.local`—never passwords or secret keys there.

The API creates its tables when it starts. On an existing PostgreSQL database it also adds patient numbers to existing records and defaults existing doctors to available.

### 2. Start the API

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e .
uvicorn app.main:app --reload --port 8000
```

API documentation: `http://localhost:8000/docs`

### 3. Start the frontend

Open a second terminal at the repository root, then run:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## API

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `GET /api/v1/dashboard/` (authenticated counts, visit queue, recent patients, and care-team workload)
- `GET|POST /api/v1/doctors/`
- `GET /api/v1/doctors/{id}`
- `PATCH /api/v1/doctors/{id}/availability`
- `GET|POST /api/v1/patients/`
- `PATCH /api/v1/patients/{id}/doctors`
- `GET /api/v1/patients/{id}`
- `GET|POST /api/v1/visits/`
- `PATCH /api/v1/visits/{id}` (assign doctor or advance visit status)

## Validation

```powershell
cd frontend
npm run build

cd ..\backend
python -m compileall app
```
