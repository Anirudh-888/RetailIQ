from typing import List, Dict, Any, Optional
from pydantic import BaseModel


class DashboardKPIs(BaseModel):
    today_revenue: float
    today_sales_count: int
    today_units_sold: int
    today_gross_profit: float
    today_gross_margin_pct: float
    current_inventory_cost_value: float
    current_inventory_retail_value: float
    critical_stock_count: int
    out_of_stock_count: int
    pending_credit_total: float
    overdue_credit_customers_count: int
    upcoming_purchases_count: int
    upcoming_purchases_value: float


class ABCItem(BaseModel):
    product_id: int
    name: str
    sku: str
    category: str
    units_sold_30d: int
    revenue_30d: float
    profit_30d: float
    revenue_share_pct: float
    cumulative_share_pct: float
    classification: str  # "A" (Top 80%), "B" (Next 15%), "C" (Bottom 5%)


class CategoryMargin(BaseModel):
    category_id: int
    category_name: str
    revenue_30d: float
    cost_30d: float
    profit_30d: float
    margin_pct: float


class DailyTrendPoint(BaseModel):
    date: str
    revenue: float
    cost: float
    profit: float
    order_count: int


class BusinessAnalyticsOut(BaseModel):
    period_days: int
    total_revenue: float
    total_cost: float
    total_gross_profit: float
    overall_gross_margin_pct: float
    inventory_turnover_ratio: float  # COGS / Average Inventory Value
    days_sales_in_inventory: float  # 365 / ITR
    daily_trends: List[DailyTrendPoint]
    abc_classification: List[ABCItem]
    category_margins: List[CategoryMargin]
    top_selling_products: List[Dict[str, Any]]
    slow_moving_products: List[Dict[str, Any]]
