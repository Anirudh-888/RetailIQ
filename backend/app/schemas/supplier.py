from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


class SupplierBase(BaseModel):
    name: str
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    reliability_score: float = Field(default=85.0, ge=0.0, le=100.0)
    default_lead_time_days: int = Field(default=2, ge=1)
    payment_terms: str = "Net 7"
    is_active: bool = True


class SupplierCreate(SupplierBase):
    pass


class SupplierOut(SupplierBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class ProductSupplierBase(BaseModel):
    product_id: int
    supplier_id: int
    unit_price: float = Field(..., gt=0)
    moq: int = Field(default=1, ge=1)
    lead_time_days: int = Field(default=2, ge=1)
    is_preferred: bool = False


class ProductSupplierCreate(ProductSupplierBase):
    pass


class ProductSupplierOut(ProductSupplierBase):
    id: int
    supplier: Optional[SupplierOut] = None

    class Config:
        from_attributes = True
