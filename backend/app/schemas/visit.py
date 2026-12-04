from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

VisitStatus = Literal["WAITING", "WITH_DOCTOR", "COMPLETED"]


class VisitCreate(BaseModel):
    patient_id: str = Field(min_length=1)
    doctor_id: str | None = Field(default=None, min_length=1)
    reason: str = Field(min_length=1, max_length=4000)


class VisitUpdate(BaseModel):
    doctor_id: str | None = Field(default=None, min_length=1)
    status: VisitStatus | None = None


class VisitRead(BaseModel):
    id: str
    patient_id: str
    patient_number: str
    patient_name: str
    doctor_id: str | None
    doctor_name: str | None
    reason: str
    status: VisitStatus
    created_at: datetime
    updated_at: datetime
