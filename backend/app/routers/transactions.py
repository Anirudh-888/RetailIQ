from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.transaction_service import TransactionService
from app.models import Sale, Purchase, StockMovement
from app.schemas.transaction import (
    SaleCreate,
    SaleOut,
    PurchaseCreate,
    PurchaseOut,
    StockAdjustmentCreate,
    StockMovementOut,
)

router = APIRouter(prefix="/api/transactions", tags=["Module 2: Sales & Purchases"])


@router.post("/sales", response_model=SaleOut)
def record_sale(payload: SaleCreate, db: Session = Depends(get_db)):
    """Shopkeeper records a sales transaction (Cash, UPI, Credit). Decrements inventory atomically."""
    service = TransactionService(db)
    return service.record_sale(payload)


@router.get("/sales", response_model=List[SaleOut])
def list_sales(limit: int = 50, db: Session = Depends(get_db)):
    """Lists recent sales transactions."""
    sales = db.query(Sale).order_by(Sale.timestamp.desc()).limit(limit).all()
    out = []
    for s in sales:
        out.append(
            SaleOut(
                id=s.id,
                invoice_no=s.invoice_no,
                customer_id=s.customer_id,
                customer_name=s.customer.name if s.customer else None,
                payment_method=s.payment_method,
                total_amount=s.total_amount,
                total_cost=s.total_cost,
                gross_profit=s.gross_profit,
                timestamp=s.timestamp,
                items=[
                    {
                        "id": item.id,
                        "product_id": item.product_id,
                        "product_name": item.product.name if item.product else "",
                        "product_sku": item.product.sku if item.product else "",
                        "quantity": item.quantity,
                        "unit_cost_price": item.unit_cost_price,
                        "unit_selling_price": item.unit_selling_price,
                        "total_price": item.total_price,
                    }
                    for item in s.items
                ],
            )
        )
    return out


@router.post("/purchases", response_model=PurchaseOut)
def record_purchase(payload: PurchaseCreate, db: Session = Depends(get_db)):
    """Shopkeeper records a stock replenishment purchase. Increments inventory atomically."""
    service = TransactionService(db)
    return service.record_purchase(payload)


@router.get("/purchases", response_model=List[PurchaseOut])
def list_purchases(limit: int = 50, db: Session = Depends(get_db)):
    """Lists recent purchase orders."""
    purchases = db.query(Purchase).order_by(Purchase.order_date.desc()).limit(limit).all()
    out = []
    for p in purchases:
        out.append(
            PurchaseOut(
                id=p.id,
                po_number=p.po_number,
                supplier_id=p.supplier_id,
                supplier_name=p.supplier.name if p.supplier else None,
                status=p.status,
                total_amount=p.total_amount,
                order_date=p.order_date,
                received_date=p.received_date,
                notes=p.notes,
                items=[
                    {
                        "id": item.id,
                        "product_id": item.product_id,
                        "product_name": item.product.name if item.product else "",
                        "quantity": item.quantity,
                        "unit_price": item.unit_price,
                        "total_price": item.total_price,
                    }
                    for item in p.items
                ],
            )
        )
    return out


@router.post("/adjust-stock", response_model=StockMovementOut)
def adjust_stock(payload: StockAdjustmentCreate, db: Session = Depends(get_db)):
    """Manual adjustment for damaged items, returns, or audit corrections."""
    service = TransactionService(db)
    return service.record_stock_adjustment(payload)


@router.get("/stock-movements", response_model=List[StockMovementOut])
def get_stock_movements(limit: int = 100, db: Session = Depends(get_db)):
    """Audit trail log of all inventory movements."""
    movements = db.query(StockMovement).order_by(StockMovement.timestamp.desc()).limit(limit).all()
    return [
        StockMovementOut(
            id=m.id,
            product_id=m.product_id,
            product_name=m.product.name if m.product else "",
            change_quantity=m.change_quantity,
            new_quantity=m.new_quantity,
            movement_type=m.movement_type,
            reference_id=m.reference_id,
            notes=m.notes,
            timestamp=m.timestamp,
        )
        for m in movements
    ]
