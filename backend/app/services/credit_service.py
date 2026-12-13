from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models import Customer, CreditTransaction
from app.schemas.customer import (
    CustomerCreate,
    CustomerUpdate,
    CustomerOut,
    CreditPaymentCreate,
    CreditTransactionOut,
    CustomerLedgerOut,
)


class CreditService:
    def __init__(self, db: Session):
        self.db = db

    def get_all_customers_ledger(self, credit_period_days: int = 15) -> List[CustomerLedgerOut]:
        """
        Retrieves all customers with credit balances, overdue aging,
        limit breach flags, and pre-formatted reminder texts.
        """
        customers = self.db.query(Customer).order_by(Customer.outstanding_balance.desc()).all()
        now = datetime.utcnow()
        results: List[CustomerLedgerOut] = []

        for c in customers:
            # Find earliest unpaid credit transaction or last credit sale
            oldest_unsettled = (
                self.db.query(func.min(CreditTransaction.timestamp))
                .filter(
                    CreditTransaction.customer_id == c.id,
                    CreditTransaction.transaction_type == "CREDIT_SALE",
                )
                .scalar()
            )

            days_overdue = 0
            if c.outstanding_balance > 0 and oldest_unsettled:
                days_since_tx = (now - oldest_unsettled).days
                days_overdue = max(0, days_since_tx - credit_period_days)

            is_breached = c.outstanding_balance > c.credit_limit

            # Formulate friendly reminder text
            reminder = ""
            if c.outstanding_balance > 0:
                reminder = (
                    f"Namaste {c.name}, this is a gentle reminder from RetailIQ Grocery Store. "
                    f"Your pending khata balance is ₹{c.outstanding_balance:,.2f} "
                    f"({f'{days_overdue} days overdue' if days_overdue > 0 else 'due shortly'}). "
                    f"Kindly arrange the payment via UPI to 98100-XXXXX or cash at the counter. Thank you!"
                )

            # Recent transactions
            tx_records = (
                self.db.query(CreditTransaction)
                .filter(CreditTransaction.customer_id == c.id)
                .order_by(CreditTransaction.timestamp.desc())
                .limit(20)
                .all()
            )

            tx_outs = [
                CreditTransactionOut(
                    id=t.id,
                    customer_id=t.customer_id,
                    transaction_type=t.transaction_type,
                    amount=t.amount,
                    balance_after=t.balance_after,
                    reference_id=t.reference_id,
                    payment_mode=t.payment_mode,
                    notes=t.notes,
                    timestamp=t.timestamp,
                )
                for t in tx_records
            ]

            results.append(
                CustomerLedgerOut(
                    id=c.id,
                    name=c.name,
                    phone=c.phone,
                    address=c.address,
                    credit_limit=c.credit_limit,
                    outstanding_balance=c.outstanding_balance,
                    created_at=c.created_at,
                    days_overdue=days_overdue,
                    is_limit_breached=is_breached,
                    reminder_message=reminder,
                    transactions=tx_outs,
                )
            )

        return results

    def record_payment(self, customer_id: int, payload: CreditPaymentCreate) -> CreditTransactionOut:
        """Records a customer debt repayment reducing their outstanding balance."""
        customer = self.db.query(Customer).filter(Customer.id == customer_id).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found.")

        new_balance = round(max(0.0, customer.outstanding_balance - payload.amount), 2)
        customer.outstanding_balance = new_balance
        self.db.add(customer)

        tx_count = self.db.query(CreditTransaction).count()
        receipt_no = f"RCPT-{datetime.utcnow().strftime('%Y%m')}-{tx_count + 101}"

        tx = CreditTransaction(
            customer_id=customer.id,
            transaction_type="PAYMENT",
            amount=payload.amount,
            balance_after=new_balance,
            reference_id=receipt_no,
            payment_mode=payload.payment_mode.upper(),
            notes=payload.notes or "Counter repayment",
            timestamp=datetime.utcnow(),
        )
        self.db.add(tx)
        self.db.commit()
        self.db.refresh(tx)

        return CreditTransactionOut(
            id=tx.id,
            customer_id=tx.customer_id,
            transaction_type=tx.transaction_type,
            amount=tx.amount,
            balance_after=tx.balance_after,
            reference_id=tx.reference_id,
            payment_mode=tx.payment_mode,
            notes=tx.notes,
            timestamp=tx.timestamp,
        )
