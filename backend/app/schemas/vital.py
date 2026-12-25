from pydantic import BaseModel, Field, model_validator
from typing import Optional
from datetime import datetime
import uuid

MEASUREMENT_FIELDS = ("systolic", "diastolic", "heart_rate", "temperature_c", "respiratory_rate", "spo2")


class VitalSignBase(BaseModel):
    systolic: Optional[int] = Field(default=None, ge=50, le=300)
    diastolic: Optional[int] = Field(default=None, ge=30, le=200)
    heart_rate: Optional[int] = Field(default=None, ge=20, le=250)
    temperature_c: Optional[float] = Field(default=None, ge=30, le=45)
    respiratory_rate: Optional[int] = Field(default=None, ge=4, le=80)
    spo2: Optional[int] = Field(default=None, ge=50, le=100)

    @model_validator(mode="after")
    def validate_measurements(self):
        if (self.systolic is None) != (self.diastolic is None):
            raise ValueError("Both systolic and diastolic blood pressure are required together")
        if self.systolic is not None and self.diastolic is not None and self.systolic <= self.diastolic:
            raise ValueError("Systolic blood pressure must be greater than diastolic")
        if not any(getattr(self, field) is not None for field in MEASUREMENT_FIELDS):
            raise ValueError("Enter at least one vital sign measurement")
        return self


class VitalSignCreate(VitalSignBase):
    measured_at: Optional[datetime] = None


class VitalSignUpdate(BaseModel):
    measured_at: Optional[datetime] = None
    systolic: Optional[int] = Field(default=None, ge=50, le=300)
    diastolic: Optional[int] = Field(default=None, ge=30, le=200)
    heart_rate: Optional[int] = Field(default=None, ge=20, le=250)
    temperature_c: Optional[float] = Field(default=None, ge=30, le=45)
    respiratory_rate: Optional[int] = Field(default=None, ge=4, le=80)
    spo2: Optional[int] = Field(default=None, ge=50, le=100)


class VitalSignResponse(BaseModel):
    id: uuid.UUID
    measured_at: datetime
    systolic: Optional[int] = None
    diastolic: Optional[int] = None
    heart_rate: Optional[int] = None
    temperature_c: Optional[float] = None
    respiratory_rate: Optional[int] = None
    spo2: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True
