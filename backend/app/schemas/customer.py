from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


class CustomerBase(BaseModel):
    name: str
    phone: str
    address: Optional[str] = None
    credit_limit: float = Field(default=5000.0, ge=0)


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    credit_limit: Optional[float] = None


class CustomerOut(CustomerBase):
    id: int
    outstanding_balance: float
    created_at: datetime

    class Config:
        from_attributes = True


class CreditPaymentCreate(BaseModel):
    amount: float = Field(..., gt=0)
    payment_mode: str = "CASH"  # CASH, UPI, BANK_TRANSFER
    notes: Optional[str] = None


class CreditTransactionOut(BaseModel):
    id: int
    customer_id: int
    transaction_type: str
    amount: float
    balance_after: float
    reference_id: Optional[str] = None
    payment_mode: Optional[str] = None
    notes: Optional[str] = None
    timestamp: datetime

    class Config:
        from_attributes = True


class CustomerLedgerOut(CustomerOut):
    transactions: List[CreditTransactionOut] = []
    days_overdue: int = 0
    is_limit_breached: bool = False
    reminder_message: str = ""
