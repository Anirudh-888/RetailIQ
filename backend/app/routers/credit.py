from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.credit_service import CreditService
from app.schemas.customer import (
    CustomerCreate,
    CustomerOut,
    CreditPaymentCreate,
    CreditTransactionOut,
    CustomerLedgerOut,
)
from app.models import Customer

router = APIRouter(prefix="/api/credit", tags=["Module 7: Customer Credit Management (Khata)"])


@router.get("/ledger", response_model=List[CustomerLedgerOut])
def get_credit_ledger(credit_period_days: int = 15, db: Session = Depends(get_db)):
    """Fetches customer khata balances, overdue aging, credit limit breaches, and friendly reminders."""
    service = CreditService(db)
    return service.get_all_customers_ledger(credit_period_days=credit_period_days)


@router.post("/customers", response_model=CustomerOut)
def create_customer(payload: CustomerCreate, db: Session = Depends(get_db)):
    """Creates a new customer profile with credit limit."""
    existing = db.query(Customer).filter(Customer.phone == payload.phone).first()
    if existing:
        raise HTTPException(status_code=400, detail="Customer with this phone already exists.")

    c = Customer(
        name=payload.name,
        phone=payload.phone,
        address=payload.address,
        credit_limit=payload.credit_limit,
        outstanding_balance=0.0,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return c


@router.post("/customers/{customer_id}/payment", response_model=CreditTransactionOut)
def record_customer_payment(
    customer_id: int,
    payload: CreditPaymentCreate,
    db: Session = Depends(get_db),
):
    """Records a debt repayment from customer (Cash, UPI)."""
    service = CreditService(db)
    return service.record_payment(customer_id, payload)
