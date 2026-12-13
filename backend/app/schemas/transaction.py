from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


# Sale Schemas
class SaleItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)
    unit_selling_price: Optional[float] = None  # If omitted, uses product's current selling_price


class SaleCreate(BaseModel):
    payment_method: str = "CASH"  # CASH, UPI, CREDIT, CARD
    customer_id: Optional[int] = None  # Required if payment_method == "CREDIT"
    items: List[SaleItemCreate] = Field(..., min_items=1)
    timestamp: Optional[datetime] = None  # If omitted, defaults to now


class SaleItemOut(BaseModel):
    id: int
    product_id: int
    product_name: Optional[str] = None
    product_sku: Optional[str] = None
    quantity: int
    unit_cost_price: float
    unit_selling_price: float
    total_price: float

    class Config:
        from_attributes = True


class SaleOut(BaseModel):
    id: int
    invoice_no: str
    customer_id: Optional[int] = None
    customer_name: Optional[str] = None
    payment_method: str
    total_amount: float
    total_cost: float
    gross_profit: float
    timestamp: datetime
    items: List[SaleItemOut] = []

    class Config:
        from_attributes = True


# Purchase Schemas
class PurchaseItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)
    unit_price: Optional[float] = None  # If omitted, uses product's cost_price or supplier catalog


class PurchaseCreate(BaseModel):
    supplier_id: int
    status: str = "RECEIVED"  # ORDERED, RECEIVED
    order_date: Optional[datetime] = None
    expected_delivery_date: Optional[datetime] = None
    notes: Optional[str] = None
    items: List[PurchaseItemCreate] = Field(..., min_items=1)


class PurchaseItemOut(BaseModel):
    id: int
    product_id: int
    product_name: Optional[str] = None
    quantity: int
    unit_price: float
    total_price: float

    class Config:
        from_attributes = True


class PurchaseOut(BaseModel):
    id: int
    po_number: str
    supplier_id: int
    supplier_name: Optional[str] = None
    status: str
    total_amount: float
    order_date: datetime
    received_date: Optional[datetime] = None
    notes: Optional[str] = None
    items: List[PurchaseItemOut] = []

    class Config:
        from_attributes = True


# Stock Movement Schemas
class StockMovementOut(BaseModel):
    id: int
    product_id: int
    product_name: Optional[str] = None
    change_quantity: int
    new_quantity: int
    movement_type: str
    reference_id: Optional[str] = None
    notes: Optional[str] = None
    timestamp: datetime

    class Config:
        from_attributes = True


class StockAdjustmentCreate(BaseModel):
    product_id: int
    change_quantity: int  # Positive for increment, negative for decrement
    movement_type: str = "ADJUSTMENT"  # ADJUSTMENT, DAMAGE, RETURN
    notes: Optional[str] = "Manual inventory adjustment"
