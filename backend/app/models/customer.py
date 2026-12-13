from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, index=True)
    phone = Column(String(20), nullable=False, unique=True, index=True)
    address = Column(String(255), nullable=True)
    credit_limit = Column(Float, default=5000.0)  # Max credit limit allowed
    outstanding_balance = Column(Float, default=0.0)  # Current amount owed
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    sales = relationship("Sale", back_populates="customer")
    credit_transactions = relationship("CreditTransaction", back_populates="customer", cascade="all, delete-orphan")


class CreditTransaction(Base):
    """
    Tracks credit debits (purchase on credit) and credits (repayment payments).
    """
    __tablename__ = "credit_transactions"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    transaction_type = Column(String(20), nullable=False)  # "CREDIT_SALE" (balance increases) or "PAYMENT" (balance decreases)
    amount = Column(Float, nullable=False)
    balance_after = Column(Float, nullable=False)
    reference_id = Column(String(50), nullable=True)  # e.g., invoice number or receipt
    payment_mode = Column(String(20), nullable=True)  # CASH, UPI, BANK_TRANSFER
    notes = Column(String(255), nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)

    # Relationships
    customer = relationship("Customer", back_populates="credit_transactions")
