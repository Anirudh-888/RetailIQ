from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base


class ProcurementRecommendation(Base):
    """
    Persisted procurement recommendations produced by the Decision Support Engine.
    Stores the analytical variables, safety stock, recommended quantity,
    winning supplier, and explainable decision rationale.
    """
    __tablename__ = "procurement_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    recommended_supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    
    current_stock = Column(Integer, nullable=False)
    forecasted_daily_demand = Column(Float, nullable=False)
    safety_stock = Column(Integer, nullable=False)
    lead_time_days = Column(Integer, nullable=False)
    moq = Column(Integer, nullable=False)
    
    recommended_quantity = Column(Integer, nullable=False)
    estimated_unit_cost = Column(Float, nullable=False)
    estimated_total_cost = Column(Float, nullable=False)
    
    urgency_level = Column(String(20), nullable=False)  # "CRITICAL" (< 2 days), "HIGH" (< 4 days), "NORMAL"
    days_of_stock_left = Column(Float, nullable=False)
    
    decision_rationale = Column(Text, nullable=False)  # Explainable justification for quantity and supplier choice
    status = Column(String(20), default="PENDING")  # PENDING, ORDERED, DISMISSED
    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    # Relationships
    product = relationship("Product", back_populates="recommendations")
    recommended_supplier = relationship("Supplier", back_populates="recommendations")
