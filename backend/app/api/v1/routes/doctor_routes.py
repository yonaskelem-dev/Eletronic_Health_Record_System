from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError

from app.db.session import get_db
from app.dependencies import get_current_user
from app.models.doctor import Doctor
from app.models.visit import Visit
from app.schemas.common import PaginatedResponse
from app.schemas.doctor import DoctorAvailabilityUpdate, DoctorCreate, DoctorRead

router = APIRouter(prefix="/doctors", tags=["doctors"])


@router.get("/", response_model=PaginatedResponse[DoctorRead])
def list_doctors(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str = "",
    db=Depends(get_db),
    _: object = Depends(get_current_user),
):
    query = db.query(Doctor)
    if search:
        term = f"%{search}%"
        query = query.filter(or_(Doctor.name.ilike(term), Doctor.doctor_id.ilike(term), Doctor.specialization.ilike(term)))
    total = query.count()
    items = query.order_by(Doctor.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": items, "total": total}


@router.post("/", response_model=DoctorRead, status_code=status.HTTP_201_CREATED)
def create_doctor(payload: DoctorCreate, db=Depends(get_db), _: object = Depends(get_current_user)):
    doctor = Doctor(**payload.model_dump())
    db.add(doctor)
    try:
        db.commit()
        db.refresh(doctor)
        return doctor
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Doctor ID already exists")


@router.get("/{record_id}", response_model=DoctorRead)
def get_doctor(record_id: str, db=Depends(get_db), _: object = Depends(get_current_user)):
    doctor = db.query(Doctor).filter(Doctor.id == record_id).first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
    return doctor


@router.patch("/{record_id}/availability", response_model=DoctorRead)
def update_doctor_availability(
    record_id: str,
    payload: DoctorAvailabilityUpdate,
    db=Depends(get_db),
    _: object = Depends(get_current_user),
):
    doctor = db.query(Doctor).filter(Doctor.id == record_id).with_for_update().populate_existing().first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")

    active_visit = (
        db.query(Visit.id)
        .filter(Visit.doctor_id == record_id, Visit.status == "WITH_DOCTOR")
        .first()
    )
    if active_visit and payload.is_available:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A doctor with an active visit cannot be marked available",
        )

    doctor.is_available = payload.is_available
    db.commit()
    db.refresh(doctor)
    return doctor
