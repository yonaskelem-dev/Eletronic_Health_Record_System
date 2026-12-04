from datetime import datetime

from pydantic import BaseModel

from app.schemas.patient import PatientRead


class RecentVisit(BaseModel):
    id: str
    patient_number: str
    patient_name: str
    doctor_name: str | None
    status: str
    created_at: datetime


class DoctorWorkload(BaseModel):
    id: str
    name: str
    specialization: str
    patient_count: int


class DashboardRead(BaseModel):
    patient_count: int
    doctor_count: int
    available_doctor_count: int
    unassigned_patient_count: int
    pending_visit_assignment_count: int
    waiting_visit_count: int
    in_progress_visit_count: int
    recent_patients: list[PatientRead]
    recent_visits: list[RecentVisit]
    doctor_workload: list[DoctorWorkload]
