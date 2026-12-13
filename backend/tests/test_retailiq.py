import pytest
from app.database import SessionLocal
from app.models import Product, Customer
from app.schemas.transaction import SaleCreate, SaleItemCreate, PurchaseCreate, PurchaseItemCreate
from app.schemas.customer import CreditPaymentCreate
from app.services.inventory_engine import InventoryEngine
from app.services.demand_engine import DemandEngine
from app.services.procurement_engine import ProcurementEngine
from app.services.credit_service import CreditService
from app.services.analytics_service import AnalyticsService
from app.services.transaction_service import TransactionService


@pytest.fixture(scope="module")
def db():
    session = SessionLocal()
    yield session
    session.close()


def test_dashboard_kpis(db):
    service = AnalyticsService(db)
    kpis = service.get_dashboard_kpis()
    assert kpis.current_inventory_cost_value > 0
    assert kpis.current_inventory_retail_value > kpis.current_inventory_cost_value
    assert isinstance(kpis.critical_stock_count, int)
    assert isinstance(kpis.pending_credit_total, float)


def test_inventory_engine_runway(db):
    engine = InventoryEngine(db)
    summary = engine.get_inventory_summary(lookback_days=30)
    assert summary.total_skus == 20
    assert len(summary.items) == 20
    assert summary.total_inventory_cost_value > 0

    # Verify days of stock left calculation exists
    for item in summary.items:
        assert item.days_of_stock_left >= 0
        assert item.runway_status in ["OUT_OF_STOCK", "CRITICAL", "WARNING", "HEALTHY", "OVERSTOCKED", "DEAD_STOCK"]
        assert item.velocity_category in ["FAST_MOVING", "MODERATE", "SLOW_MOVING", "DEAD_STOCK"]

    # Check Saffron dead stock
    saffron = next(x for x in summary.items if x.sku == "PRD-SAFFRON-1G")
    assert saffron.velocity_category == "DEAD_STOCK"


def test_record_sale_and_inventory_decrement(db):
    tx_service = TransactionService(db)
    product = db.query(Product).filter(Product.id == 1).first()
    stock_before = product.current_stock

    sale_in = SaleCreate(
        payment_method="UPI",
        items=[
            SaleItemCreate(
                product_id=product.id,
                quantity=2,
                unit_selling_price=30.0,
            )
        ],
    )
    sale_out = tx_service.record_sale(sale_in)
    assert sale_out.total_amount == 60.0

    db.refresh(product)
    assert product.current_stock == stock_before - 2


def test_record_credit_sale_and_customer_ledger(db):
    tx_service = TransactionService(db)
    credit_service = CreditService(db)

    customer = db.query(Customer).filter(Customer.outstanding_balance > 0).first()
    bal_before = customer.outstanding_balance

    sale_in = SaleCreate(
        payment_method="CREDIT",
        customer_id=customer.id,
        items=[
            SaleItemCreate(
                product_id=2,
                quantity=1,
                unit_selling_price=40.0,
            )
        ],
    )
    sale_out = tx_service.record_sale(sale_in)
    assert sale_out.payment_method == "CREDIT"

    db.refresh(customer)
    assert customer.outstanding_balance == round(bal_before + 40.0, 2)


def test_customer_debt_repayment(db):
    credit_service = CreditService(db)
    customer = db.query(Customer).filter(Customer.outstanding_balance > 100).first()
    bal_before = customer.outstanding_balance

    tx_out = credit_service.record_payment(
        customer_id=customer.id,
        payload=CreditPaymentCreate(amount=100.0, payment_mode="UPI", notes="Counter repayment"),
    )
    assert tx_out.balance_after == round(bal_before - 100.0, 2)
    db.refresh(customer)
    assert customer.outstanding_balance == round(bal_before - 100.0, 2)


def test_record_purchase_restock(db):
    tx_service = TransactionService(db)
    product = db.query(Product).filter(Product.id == 4).first()
    stock_before = product.current_stock

    po_in = PurchaseCreate(
        supplier_id=1,
        status="RECEIVED",
        notes="Automated test purchase",
        items=[
            PurchaseItemCreate(
                product_id=product.id,
                quantity=10,
                unit_price=215.0,
            )
        ],
    )
    po_out = tx_service.record_purchase(po_in)
    assert po_out.status == "RECEIVED"

    db.refresh(product)
    assert product.current_stock == stock_before + 10


def test_demand_forecasting_tournament(db):
    engine = DemandEngine(db)
    res = engine.analyze_product_demand(product_id=1, history_days=60)
    assert res.product_id == 1
    assert len(res.models) == 4

    for m in res.models:
        assert m.mae >= 0.0
        assert m.rmse >= 0.0
        assert m.mape >= 0.0
        assert len(m.forecast_curve) == 7

    assert any(m.is_best_model for m in res.models)
    assert res.recommended_daily_demand > 0


def test_procurement_decision_engine_and_supplier_mcda(db):
    engine = ProcurementEngine(db)
    plan = engine.generate_recommendations(order_cycle_days=7, budget_limit=25000)
    assert plan.total_items_to_order > 0
    assert len(plan.recommendations) > 0

    first_rec = plan.recommendations[0]
    assert first_rec.recommended_order_quantity > 0
    assert first_rec.safety_stock > 0
    assert first_rec.reorder_point > 0
    assert len(first_rec.decision_rationale) > 20
    assert len(first_rec.supplier_options) >= 2

    for opt in first_rec.supplier_options:
        assert 0.0 <= opt.composite_score <= 100.0
        assert opt.reliability_score > 0
        assert opt.lead_time_days > 0


def test_business_analytics_and_abc(db):
    service = AnalyticsService(db)
    analytics = service.get_business_analytics(period_days=30)
    assert analytics.total_revenue > 0
    assert analytics.inventory_turnover_ratio > 0
    assert len(analytics.daily_trends) > 0
    assert len(analytics.abc_classification) == 20

    classes = {x.classification for x in analytics.abc_classification}
    assert "A" in classes
    assert "B" in classes
