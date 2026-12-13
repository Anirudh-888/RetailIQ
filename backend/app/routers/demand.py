from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.demand_engine import DemandEngine
from app.schemas.demand import DemandAnalysisOut

router = APIRouter(prefix="/api/demand", tags=["Module 4: Demand Analysis Engine ⭐"])


@router.get("/analyze/{product_id}", response_model=DemandAnalysisOut)
def analyze_product_demand(product_id: int, history_days: int = 90, db: Session = Depends(get_db)):
    """
    Executes the Demand Forecast Tournament for a product:
    Compares Simple Moving Average (SMA), Weighted Moving Average (WMA),
    Holt's Exponential Smoothing, and Machine Learning Ridge Regressor.
    Outputs MAE, RMSE, and MAPE errors and selects the best model.
    """
    engine = DemandEngine(db)
    try:
        return engine.analyze_product_demand(product_id, history_days=history_days)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
