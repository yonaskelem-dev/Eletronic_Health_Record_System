import uuid
from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, String, Table, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

patient_doctor_assignments = Table(
    "patient_doctor_assignments",
    Base.metadata,
    Column("patient_id", String(36), ForeignKey("patients.id", ondelete="CASCADE"), primary_key=True),
    Column("doctor_id", String(36), ForeignKey("doctors.id", ondelete="CASCADE"), primary_key=True, index=True),
)


class Patient(Base):
    __tablename__ = "patients"
    __table_args__ = (
        CheckConstraint("age >= 0 AND age <= 150", name="ck_patient_age"),
        Index("uq_patients_patient_number", "patient_number", unique=True),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_number: Mapped[str] = mapped_column(String(20), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    gender: Mapped[str] = mapped_column(String(50), nullable=False)
    phone: Mapped[str] = mapped_column(String(50), nullable=False)
    medical_history: Mapped[str] = mapped_column(Text, default="", nullable=False)
    allergies: Mapped[str] = mapped_column(Text, default="", nullable=False)
    medications: Mapped[str] = mapped_column(Text, default="", nullable=False)
    lab_results: Mapped[str] = mapped_column(Text, default="", nullable=False)
    imaging_reports: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
    doctors: Mapped[list["Doctor"]] = relationship(
        "Doctor",
        secondary=patient_doctor_assignments,
        back_populates="patients",
    )
    visits: Mapped[list["Visit"]] = relationship("Visit", back_populates="patient")

    @property
    def doctor_ids(self) -> list[str]:
        return [doctor.id for doctor in self.doctors]

    @property
    def doctor_names(self) -> list[str]:
        return [doctor.name for doctor in self.doctors]
