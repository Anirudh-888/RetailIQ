from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, unique=True, index=True)
    contact_person = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=True)
    email = Column(String(100), nullable=True)
    address = Column(String(255), nullable=True)
    reliability_score = Column(Float, default=85.0)  # 0 to 100 percentage based on fulfillment & on-time delivery
    default_lead_time_days = Column(Integer, default=2)
    payment_terms = Column(String(50), default="Net 7")  # e.g., "Cash on Delivery", "Net 7", "Net 15"
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    product_links = relationship("ProductSupplier", back_populates="supplier", cascade="all, delete-orphan")
    purchases = relationship("Purchase", back_populates="supplier")
    recommendations = relationship("ProcurementRecommendation", back_populates="recommended_supplier")


class ProductSupplier(Base):
    """
    Supplier catalog for products: Each product can have multiple suppliers with
    different unit purchase prices, MOQs, and lead times.
    """
    __tablename__ = "product_suppliers"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    unit_price = Column(Float, nullable=False)  # Supplier specific purchase price
    moq = Column(Integer, default=1, nullable=False)  # Minimum order quantity
    lead_time_days = Column(Integer, default=2, nullable=False)  # Specific lead time for this SKU
    is_preferred = Column(Boolean, default=False)

    # Relationships
    product = relationship("Product", back_populates="supplier_links")
    supplier = relationship("Supplier", back_populates="product_links")
