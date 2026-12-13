from typing import List, Optional
from pydantic import BaseModel


class SupplierComparisonOption(BaseModel):
    supplier_id: int
    supplier_name: str
    unit_price: float
    moq: int
    lead_time_days: int
    reliability_score: float  # e.g., 92.0%
    payment_terms: str
    composite_score: float  # MCDA weighted score (0-100)
    is_recommended: bool
    rationale_bullets: List[str]


class ProcurementItemRecommendation(BaseModel):
    product_id: int
    product_name: str
    sku: str
    category: str
    current_stock: int
    avg_daily_demand: float
    days_of_stock_left: float
    urgency_level: str  # "CRITICAL", "HIGH", "NORMAL"
    safety_stock: int
    reorder_point: int
    lead_time_days: int
    supplier_moq: int
    recommended_order_quantity: int
    unit_purchase_cost: float
    total_order_cost: float
    recommended_supplier_id: int
    recommended_supplier_name: str
    decision_rationale: str  # Transparent engineering explanation
    supplier_options: List[SupplierComparisonOption] = []


class ProcurementPlanOut(BaseModel):
    total_items_to_order: int
    total_procurement_cost: float
    budget_allocated: Optional[float] = None
    budget_utilized_percentage: Optional[float] = None
    is_budget_exceeded: bool = False
    critical_items_count: int
    recommendations: List[ProcurementItemRecommendation] = []
