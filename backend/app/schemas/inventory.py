from typing import Optional, List
from pydantic import BaseModel


class StockRunwayItem(BaseModel):
    product_id: int
    sku: str
    name: str
    category: str
    current_stock: int
    min_stock_threshold: int
    cost_price: float
    selling_price: float
    stock_value_cost: float
    stock_value_retail: float
    avg_daily_sales: float
    days_of_stock_left: float  # e.g., 3.2 days
    runway_status: str  # "OUT_OF_STOCK", "CRITICAL" (< 2 days), "WARNING" (< 4 days), "HEALTHY" (> 4 days), "OVERSTOCKED" (> 30 days)
    velocity_category: str  # "FAST_MOVING", "MODERATE", "SLOW_MOVING", "DEAD_STOCK"
    last_sold_date: Optional[str] = None
    days_since_last_sale: Optional[int] = None
    stockout_count_30d: int = 0


class InventorySummary(BaseModel):
    total_skus: int
    total_stock_units: int
    total_inventory_cost_value: float
    total_inventory_retail_value: float
    potential_gross_profit: float
    out_of_stock_skus: int
    critical_stock_skus: int
    warning_stock_skus: int
    healthy_stock_skus: int
    dead_stock_skus: int
    fast_moving_skus: int
    slow_moving_skus: int
    items: List[StockRunwayItem] = []
