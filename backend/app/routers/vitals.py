import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.patient import Patient
from app.models.vital import VitalSign
from app.routers.patient import get_current_patient
from app.schemas.vital import (
    MEASUREMENT_FIELDS,
    VitalSignCreate,
    VitalSignResponse,
    VitalSignUpdate,
)

router = APIRouter(prefix="/vitals", tags=["vitals"])


def _normalize_measured_at(value: Optional[datetime]) -> datetime:
    now = datetime.now(timezone.utc)
    if value is None:
        return now
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    if value > now:
        return now
    return value


def _first_validation_message(exc: ValidationError) -> str:
    msg = exc.errors()[0].get("msg", "Invalid vital sign value")
    return msg.removeprefix("Value error, ")


@router.post("/log", response_model=VitalSignResponse, status_code=status.HTTP_201_CREATED)
def log_vitals(
    payload: VitalSignCreate,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    vital = VitalSign(
        patient_id=current_patient.id,
        measured_at=_normalize_measured_at(payload.measured_at),
        systolic=payload.systolic,
        diastolic=payload.diastolic,
        heart_rate=payload.heart_rate,
        temperature_c=payload.temperature_c,
        respiratory_rate=payload.respiratory_rate,
        spo2=payload.spo2,
    )
    db.add(vital)
    db.commit()
    db.refresh(vital)
    return vital


@router.get("/history", response_model=list[VitalSignResponse])
def vital_history(
    days: int = Query(30, ge=1, le=365),
    limit: int = Query(200, ge=1, le=500),
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    return (
        db.query(VitalSign)
        .filter(
            VitalSign.patient_id == current_patient.id,
            VitalSign.measured_at >= cutoff,
        )
        .order_by(VitalSign.measured_at.desc())
        .limit(limit)
        .all()
    )


@router.put("/{vital_id}", response_model=VitalSignResponse)
def update_vital(
    vital_id: uuid.UUID,
    payload: VitalSignUpdate,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    vital = db.query(VitalSign).filter(
        VitalSign.id == vital_id,
        VitalSign.patient_id == current_patient.id,
    ).first()
    if not vital:
        raise HTTPException(status_code=404, detail="Vital sign entry not found")

    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="No vital sign fields to update")

    merged = {
        field: update_data[field] if field in update_data else getattr(vital, field)
        for field in MEASUREMENT_FIELDS
    }
    try:
        validated = VitalSignCreate(**merged)
    except ValidationError as exc:
        raise HTTPException(status_code=400, detail=_first_validation_message(exc))

    for field in MEASUREMENT_FIELDS:
        setattr(vital, field, getattr(validated, field))
    if update_data.get("measured_at") is not None:
        vital.measured_at = _normalize_measured_at(update_data["measured_at"])

    db.commit()
    db.refresh(vital)
    return vital


@router.delete("/{vital_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vital(
    vital_id: uuid.UUID,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    vital = db.query(VitalSign).filter(
        VitalSign.id == vital_id,
        VitalSign.patient_id == current_patient.id,
    ).first()
    if not vital:
        raise HTTPException(status_code=404, detail="Vital sign entry not found")
    db.delete(vital)
    db.commit()
