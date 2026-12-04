from datetime import datetime
from pydantic import BaseModel, Field


class DoctorCreate(BaseModel):
    doctor_id: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=200)
    address: str = Field(min_length=1, max_length=500)
    phone: str = Field(min_length=1, max_length=50)
    specialization: str = Field(min_length=1, max_length=200)
    is_available: bool = True

class DoctorRead(DoctorCreate):
    id: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DoctorAvailabilityUpdate(BaseModel):
    is_available: bool
