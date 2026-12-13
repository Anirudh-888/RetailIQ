from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.analytics_service import AnalyticsService
from app.schemas.analytics import BusinessAnalyticsOut

router = APIRouter(prefix="/api/analytics", tags=["Module 8: Business Analytics"])


@router.get("/overview", response_model=BusinessAnalyticsOut)
def get_business_analytics(
    period_days: int = Query(30, ge=7, le=90, description="Analysis window in days"),
    db: Session = Depends(get_db),
):
    """
    Computes business performance metrics:
    Sales & Gross Profit trends, ABC Inventory Pareto classification,
    Category margins, and Inventory Turnover Ratio (ITR).
    """
    service = AnalyticsService(db)
    return service.get_business_analytics(period_days=period_days)
