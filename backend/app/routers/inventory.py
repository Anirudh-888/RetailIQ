from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.inventory_engine import InventoryEngine
from app.schemas.inventory import InventorySummary, StockRunwayItem

router = APIRouter(prefix="/api/inventory", tags=["Module 3: Inventory Engine"])


@router.get("/summary", response_model=InventorySummary)
def get_inventory_summary(lookback_days: int = 30, db: Session = Depends(get_db)):
    """
    Computes real-time inventory runway analysis, days of stock left,
    stock velocity classification, dead stock flags, and stockout events.
    """
    engine = InventoryEngine(db)
    return engine.get_inventory_summary(lookback_days=lookback_days)


@router.get("/product/{product_id}", response_model=StockRunwayItem)
def get_product_runway(product_id: int, lookback_days: int = 30, db: Session = Depends(get_db)):
    """Computes runway analysis for a specific product."""
    engine = InventoryEngine(db)
    item = engine.get_product_stock_runway(product_id, lookback_days=lookback_days)
    if not item:
        raise HTTPException(status_code=404, detail="Product not found.")
    return item
