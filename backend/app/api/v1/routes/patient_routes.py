from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, text
from sqlalchemy.orm import selectinload

from app.db.session import get_db
from app.dependencies import get_current_user
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.schemas.common import PaginatedResponse
from app.schemas.patient import PatientCreate, PatientDoctorAssignmentsUpdate, PatientRead

router = APIRouter(prefix="/patients", tags=["patients"])


@router.get("/", response_model=PaginatedResponse[PatientRead])
def list_patients(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str = "",
    db=Depends(get_db),
    _: object = Depends(get_current_user),
):
    query = db.query(Patient).options(selectinload(Patient.doctors))
    if search:
        term = f"%{search}%"
        query = query.filter(or_(Patient.name.ilike(term), Patient.phone.ilike(term)))
    total = query.count()
    items = query.order_by(Patient.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": items, "total": total}


@router.post("/", response_model=PatientRead, status_code=status.HTTP_201_CREATED)
def create_patient(payload: PatientCreate, db=Depends(get_db), _: object = Depends(get_current_user)):
    doctor_ids = set(payload.doctor_ids)
    doctors = db.query(Doctor).filter(Doctor.id.in_(doctor_ids)).all()
    if len(doctors) != len(doctor_ids):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more doctors were not found")

    patient_data = payload.model_dump(exclude={"doctor_ids"})
    patient_number_value = db.execute(text("SELECT nextval('patient_number_seq')")).scalar_one()
    patient_number = f"PAT-{patient_number_value:03d}"
    patient = Patient(**patient_data, patient_number=patient_number, doctors=doctors)
    db.add(patient)
    db.commit()
    db.refresh(patient)
    db.refresh(patient, attribute_names=["doctors"])
    return patient


@router.patch("/{record_id}/doctors", response_model=PatientRead)
def assign_patient_doctors(
    record_id: str,
    payload: PatientDoctorAssignmentsUpdate,
    db=Depends(get_db),
    _: object = Depends(get_current_user),
):
    patient = db.query(Patient).options(selectinload(Patient.doctors)).filter(Patient.id == record_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    doctor_ids = set(payload.doctor_ids)
    doctors = db.query(Doctor).filter(Doctor.id.in_(doctor_ids)).all()
    if len(doctors) != len(doctor_ids):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more doctors were not found")

    patient.doctors = doctors
    patient.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(patient)
    db.refresh(patient, attribute_names=["doctors"])
    return patient


@router.get("/{record_id}", response_model=PatientRead)
def get_patient(record_id: str, db=Depends(get_db), _: object = Depends(get_current_user)):
    patient = db.query(Patient).options(selectinload(Patient.doctors)).filter(Patient.id == record_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
    return patient
