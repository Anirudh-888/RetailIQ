from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.procurement_engine import ProcurementEngine
from app.services.transaction_service import TransactionService
from app.schemas.procurement import ProcurementPlanOut
from app.schemas.transaction import PurchaseCreate, PurchaseItemCreate, PurchaseOut

router = APIRouter(prefix="/api/procurement", tags=["Module 5 & 6: Procurement Recommendation & Supplier Comparison"])


@router.get("/recommendations", response_model=ProcurementPlanOut)
def get_procurement_recommendations(
    order_cycle_days: int = Query(7, ge=1, le=30, description="Planning review cycle in days"),
    budget_limit: Optional[float] = Query(None, ge=0, description="Optional available purchasing budget"),
    service_level: float = Query(0.95, ge=0.80, le=0.99, description="Target customer cycle-service level"),
    db: Session = Depends(get_db),
):
    """
    Decision Support Engine:
    Computes optimal purchase quantities based on Forecast Demand, Safety Stock,
    Supplier Lead Time, MOQ, and Available Purchasing Budget.
    Also executes MCDA Supplier Comparison with Explainable Decision Rationales!
    """
    # Map service level to Z-score
    z_map = {0.80: 0.84, 0.85: 1.04, 0.90: 1.28, 0.95: 1.65, 0.99: 2.33}
    z_score = z_map.get(round(service_level, 2), 1.65)

    engine = ProcurementEngine(db)
    return engine.generate_recommendations(
        order_cycle_days=order_cycle_days,
        service_level_z=z_score,
        budget_limit=budget_limit,
    )


@router.post("/execute-order", response_model=PurchaseOut)
def execute_procurement_order(
    product_id: int,
    supplier_id: int,
    quantity: int,
    unit_price: float,
    notes: Optional[str] = "Auto-generated from Procurement Engine recommendation",
    db: Session = Depends(get_db),
):
    """Converts a procurement recommendation directly into an active Purchase Order in 1 click!"""
    tx_service = TransactionService(db)
    payload = PurchaseCreate(
        supplier_id=supplier_id,
        status="RECEIVED",
        notes=notes,
        items=[
            PurchaseItemCreate(
                product_id=product_id,
                quantity=quantity,
                unit_price=unit_price,
            )
        ],
    )
    return tx_service.record_purchase(payload)
