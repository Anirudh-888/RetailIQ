from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.analytics_service import AnalyticsService
from app.schemas.analytics import DashboardKPIs

router = APIRouter(prefix="/api/dashboard", tags=["Module 1: Retailer Dashboard"])


@router.get("/kpis", response_model=DashboardKPIs)
def get_dashboard_kpis(db: Session = Depends(get_db)):
    """Fetches real-time operational pulse KPIs for the retail storekeeper."""
    service = AnalyticsService(db)
    return service.get_dashboard_kpis()
