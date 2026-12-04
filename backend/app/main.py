from sqlalchemy import inspect, text
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.security import hash_password
from app.core.config import settings
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import doctor, patient, user, visit
from app.models.user import User

app = FastAPI(title="Electronic Health Record API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    with engine.begin() as connection:
        connection.execute(text("CREATE SEQUENCE IF NOT EXISTS patient_number_seq"))

    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE patients ADD COLUMN IF NOT EXISTS patient_number VARCHAR(20)"))
        connection.execute(text(
            "UPDATE patients SET patient_number = "
            "'PAT-' || LPAD(nextval('patient_number_seq')::text, 3, '0') "
            "WHERE patient_number IS NULL"
        ))
        connection.execute(text("ALTER TABLE patients ALTER COLUMN patient_number SET NOT NULL"))
        connection.execute(text(
            "CREATE UNIQUE INDEX IF NOT EXISTS uq_patients_patient_number "
            "ON patients (patient_number)"
        ))
        connection.execute(text(
            "ALTER TABLE doctors ADD COLUMN IF NOT EXISTS "
            "is_available BOOLEAN NOT NULL DEFAULT TRUE"
        ))

        if "patient_primary_doctors" in inspect(connection).get_table_names():
            connection.execute(text(
                "INSERT INTO patient_doctor_assignments (patient_id, doctor_id) "
                "SELECT patient_id, doctor_id FROM patient_primary_doctors "
                "ON CONFLICT (patient_id, doctor_id) DO NOTHING"
            ))
            connection.execute(text("DROP TABLE patient_primary_doctors"))

        connection.execute(text("DROP INDEX IF EXISTS uq_patient_one_doctor"))

    db = SessionLocal()
    try:
        for username in ("admin", "username"):
            if not db.query(User).filter(User.username == username).first():
                db.add(User(username=username, password_hash=hash_password("password"), role="admin"))
        db.commit()
    finally:
        db.close()


app.include_router(api_router, prefix="/api/v1")


@app.get("/health")
def health():
    return {"status": "ok"}
