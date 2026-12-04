from datetime import datetime
from pydantic import BaseModel, Field


class PatientBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    age: int = Field(ge=0, le=150)
    gender: str = Field(min_length=1, max_length=50)
    phone: str = Field(min_length=1, max_length=50)
    medical_history: str = ""
    allergies: str = ""
    medications: str = ""
    lab_results: str = ""
    imaging_reports: str = ""


class PatientCreate(PatientBase):
    doctor_ids: list[str] = Field(min_length=1, max_length=50)


class PatientRead(PatientBase):
    id: str
    patient_number: str
    created_at: datetime
    updated_at: datetime
    doctor_ids: list[str] = Field(default_factory=list)
    doctor_names: list[str] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class PatientDoctorAssignmentsUpdate(BaseModel):
    doctor_ids: list[str] = Field(min_length=1, max_length=50)
