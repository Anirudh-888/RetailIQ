from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base


class Sale(Base):
    __tablename__ = "sales"

    id = Column(Integer, primary_key=True, index=True)
    invoice_no = Column(String(50), unique=True, nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)  # Nullable for anonymous cash/UPI sales
    payment_method = Column(String(20), default="CASH")  # CASH, UPI, CREDIT, CARD
    total_amount = Column(Float, nullable=False)  # Total sales revenue
    total_cost = Column(Float, nullable=False, default=0.0)  # Total COGS
    gross_profit = Column(Float, nullable=False, default=0.0)  # total_amount - total_cost
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)

    # Relationships
    customer = relationship("Customer", back_populates="sales")
    items = relationship("SaleItem", back_populates="sale", cascade="all, delete-orphan")


class SaleItem(Base):
    __tablename__ = "sale_items"

    id = Column(Integer, primary_key=True, index=True)
    sale_id = Column(Integer, ForeignKey("sales.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_cost_price = Column(Float, nullable=False)
    unit_selling_price = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)

    # Relationships
    sale = relationship("Sale", back_populates="items")
    product = relationship("Product", back_populates="sale_items")


class Purchase(Base):
    __tablename__ = "purchases"

    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String(50), unique=True, nullable=False, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    status = Column(String(20), default="RECEIVED")  # ORDERED, RECEIVED, CANCELLED
    total_amount = Column(Float, nullable=False)
    order_date = Column(DateTime, default=datetime.utcnow, index=True)
    received_date = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    supplier = relationship("Supplier", back_populates="purchases")
    items = relationship("PurchaseItem", back_populates="purchase", cascade="all, delete-orphan")


class PurchaseItem(Base):
    __tablename__ = "purchase_items"

    id = Column(Integer, primary_key=True, index=True)
    purchase_id = Column(Integer, ForeignKey("purchases.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)

    # Relationships
    purchase = relationship("Purchase", back_populates="items")
    product = relationship("Product", back_populates="purchase_items")


class StockMovement(Base):
    """
    Every inventory change (sale decrement, purchase increment, adjustment)
    is recorded with an immutable audit log.
    """
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    change_quantity = Column(Integer, nullable=False)  # e.g. -5 for sale, +20 for purchase
    new_quantity = Column(Integer, nullable=False)  # Stock level immediately after this change
    movement_type = Column(String(20), nullable=False)  # SALE, PURCHASE, ADJUSTMENT, RETURN, DAMAGE
    reference_id = Column(String(50), nullable=True)  # invoice_no or po_number
    notes = Column(String(255), nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)

    # Relationships
    product = relationship("Product", back_populates="stock_movements")
