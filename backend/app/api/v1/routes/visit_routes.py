from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case
from sqlalchemy.orm import joinedload

from app.db.session import get_db
from app.dependencies import get_current_user
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.models.visit import Visit
from app.schemas.common import PaginatedResponse
from app.schemas.visit import VisitCreate, VisitRead, VisitUpdate

router = APIRouter(prefix="/visits", tags=["visits"])


def serialize_visit(visit: Visit) -> VisitRead:
    return VisitRead(
        id=visit.id,
        patient_id=visit.patient_id,
        patient_number=visit.patient.patient_number,
        patient_name=visit.patient.name,
        doctor_id=visit.doctor_id,
        doctor_name=visit.doctor.name if visit.doctor else None,
        reason=visit.reason,
        status=visit.status,
        created_at=visit.created_at,
        updated_at=visit.updated_at,
    )


@router.get("/", response_model=PaginatedResponse[VisitRead])
def list_visits(
    page: int = Query(1, ge=1),
    page_size: int = Query(100, ge=1, le=100),
    visit_status: str | None = Query(None, alias="status", pattern="^(WAITING|WITH_DOCTOR|COMPLETED)$"),
    db=Depends(get_db),
    _: object = Depends(get_current_user),
):
    query = db.query(Visit).options(joinedload(Visit.patient), joinedload(Visit.doctor))
    if visit_status:
        query = query.filter(Visit.status == visit_status)

    total = query.count()
    visits = (
        query.order_by(
            case(
                (Visit.status == "WAITING", 0),
                (Visit.status == "WITH_DOCTOR", 1),
                else_=2,
            ),
            Visit.created_at.asc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return {"items": [serialize_visit(visit) for visit in visits], "total": total}


@router.post("/", response_model=VisitRead, status_code=status.HTTP_201_CREATED)
def create_visit(payload: VisitCreate, db=Depends(get_db), _: object = Depends(get_current_user)):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    doctor = None
    if payload.doctor_id:
        doctor = (
            db.query(Doctor)
            .filter(Doctor.id == payload.doctor_id)
            .with_for_update()
            .populate_existing()
            .first()
        )
        if not doctor:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
        if not doctor.is_available:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Selected doctor is not available")

    visit = Visit(patient=patient, doctor=doctor, reason=payload.reason, status="WAITING")
    db.add(visit)
    db.commit()
    visit = (
        db.query(Visit)
        .options(joinedload(Visit.patient), joinedload(Visit.doctor))
        .filter(Visit.id == visit.id)
        .one()
    )
    return serialize_visit(visit)


@router.patch("/{record_id}", response_model=VisitRead)
def update_visit(
    record_id: str,
    payload: VisitUpdate,
    db=Depends(get_db),
    _: object = Depends(get_current_user),
):
    visit = db.query(Visit).filter(Visit.id == record_id).with_for_update().first()
    if not visit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visit not found")
    if not payload.model_fields_set:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Provide a doctor assignment or status")

    current_status = visit.status
    if "doctor_id" in payload.model_fields_set:
        if current_status != "WAITING":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="The treating doctor can only be changed while the visit is waiting",
            )
        if payload.doctor_id is None:
            visit.doctor = None
        else:
            doctor = (
                db.query(Doctor)
                .filter(Doctor.id == payload.doctor_id)
                .with_for_update()
                .populate_existing()
                .first()
            )
            if not doctor:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
            if not doctor.is_available:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Selected doctor is not available")
            visit.doctor = doctor

    if payload.status and payload.status != current_status:
        allowed_transitions = {
            "WAITING": "WITH_DOCTOR",
            "WITH_DOCTOR": "COMPLETED",
        }
        if allowed_transitions.get(current_status) != payload.status:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Visit status must progress from Waiting to With Doctor to Completed",
            )

        if payload.status == "WITH_DOCTOR":
            db.flush()
            if not visit.doctor_id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Assign an available doctor before starting the visit",
                )
            doctor = (
                db.query(Doctor)
                .filter(Doctor.id == visit.doctor_id)
                .with_for_update()
                .populate_existing()
                .first()
            )
            if not doctor:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
            if not doctor.is_available:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Assigned doctor is not available")
            visit.status = "WITH_DOCTOR"
            doctor.is_available = False
        else:
            visit.status = "COMPLETED"
            if visit.doctor_id:
                doctor = (
                    db.query(Doctor)
                    .filter(Doctor.id == visit.doctor_id)
                    .with_for_update()
                    .populate_existing()
                    .first()
                )
                if doctor:
                    doctor.is_available = True

    db.commit()
    updated_visit = (
        db.query(Visit)
        .options(joinedload(Visit.patient), joinedload(Visit.doctor))
        .filter(Visit.id == record_id)
        .one()
    )
    return serialize_visit(updated_visit)
