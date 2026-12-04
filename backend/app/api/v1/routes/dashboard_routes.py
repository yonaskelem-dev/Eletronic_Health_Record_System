from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import joinedload, selectinload

from app.db.session import get_db
from app.dependencies import get_current_user
from app.models.doctor import Doctor
from app.models.patient import Patient, patient_doctor_assignments
from app.models.visit import Visit
from app.schemas.dashboard import DashboardRead, DoctorWorkload, RecentVisit
from app.schemas.patient import PatientRead

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/", response_model=DashboardRead)
def get_dashboard(db=Depends(get_db), _: object = Depends(get_current_user)):
    patient_count = db.query(func.count(Patient.id)).scalar() or 0
    doctor_count = db.query(func.count(Doctor.id)).scalar() or 0
    available_doctor_count = db.query(func.count(Doctor.id)).filter(Doctor.is_available.is_(True)).scalar() or 0
    unassigned_patient_count = (
        db.query(func.count(Patient.id))
        .filter(~Patient.doctors.any())
        .scalar()
        or 0
    )
    pending_visit_assignment_count = (
        db.query(func.count(Visit.id))
        .filter(Visit.status == "WAITING", Visit.doctor_id.is_(None))
        .scalar()
        or 0
    )
    waiting_visit_count = db.query(func.count(Visit.id)).filter(Visit.status == "WAITING").scalar() or 0
    in_progress_visit_count = db.query(func.count(Visit.id)).filter(Visit.status == "WITH_DOCTOR").scalar() or 0

    recent_patients = (
        db.query(Patient)
        .options(selectinload(Patient.doctors))
        .order_by(Patient.created_at.desc())
        .limit(5)
        .all()
    )
    recent_visits = (
        db.query(Visit)
        .options(joinedload(Visit.patient), joinedload(Visit.doctor))
        .order_by(Visit.created_at.desc())
        .limit(5)
        .all()
    )
    workload_rows = (
        db.query(
            Doctor.id.label("id"),
            Doctor.name.label("name"),
            Doctor.specialization.label("specialization"),
            func.count(patient_doctor_assignments.c.patient_id).label("patient_count"),
        )
        .outerjoin(patient_doctor_assignments, Doctor.id == patient_doctor_assignments.c.doctor_id)
        .group_by(Doctor.id, Doctor.name, Doctor.specialization)
        .order_by(func.count(patient_doctor_assignments.c.patient_id).desc(), Doctor.name.asc())
        .all()
    )

    return DashboardRead(
        patient_count=patient_count,
        doctor_count=doctor_count,
        available_doctor_count=available_doctor_count,
        unassigned_patient_count=unassigned_patient_count,
        pending_visit_assignment_count=pending_visit_assignment_count,
        waiting_visit_count=waiting_visit_count,
        in_progress_visit_count=in_progress_visit_count,
        recent_patients=[PatientRead.model_validate(patient) for patient in recent_patients],
        recent_visits=[
            RecentVisit(
                id=visit.id,
                patient_number=visit.patient.patient_number,
                patient_name=visit.patient.name,
                doctor_name=visit.doctor.name if visit.doctor else None,
                status=visit.status,
                created_at=visit.created_at,
            )
            for visit in recent_visits
        ],
        doctor_workload=[DoctorWorkload.model_validate(row._mapping) for row in workload_rows],
    )
