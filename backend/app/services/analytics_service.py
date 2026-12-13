from datetime import datetime, timedelta
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models import Product, Sale, SaleItem, Purchase, Customer, Category
from app.schemas.analytics import (
    DashboardKPIs,
    BusinessAnalyticsOut,
    DailyTrendPoint,
    ABCItem,
    CategoryMargin,
)


class AnalyticsService:
    def __init__(self, db: Session):
        self.db = db

    def get_dashboard_kpis(self) -> DashboardKPIs:
        """Module 1: Real-time Operational Retailer Dashboard KPIs."""
        now = datetime.utcnow()
        today_start = datetime(now.year, now.month, now.day, 0, 0, 0)

        # Today's sales aggregate
        today_sales = (
            self.db.query(
                func.count(Sale.id).label("sales_count"),
                func.coalesce(func.sum(Sale.total_amount), 0.0).label("revenue"),
                func.coalesce(func.sum(Sale.gross_profit), 0.0).label("profit"),
            )
            .filter(Sale.timestamp >= today_start)
            .first()
        )

        today_rev = float(today_sales.revenue) if today_sales else 0.0
        today_prof = float(today_sales.profit) if today_sales else 0.0
        today_count = int(today_sales.sales_count) if today_sales else 0
        today_margin = round((today_prof / today_rev * 100.0), 1) if today_rev > 0 else 0.0

        # Today's units sold
        today_units = (
            self.db.query(func.coalesce(func.sum(SaleItem.quantity), 0))
            .join(Sale, SaleItem.sale_id == Sale.id)
            .filter(Sale.timestamp >= today_start)
            .scalar()
            or 0
        )

        # Inventory valuation & low-stock check
        products = self.db.query(Product).filter(Product.is_active == True).all()
        inv_cost = 0.0
        inv_retail = 0.0
        out_of_stock = 0
        critical_stock = 0

        for p in products:
            inv_cost += p.current_stock * p.cost_price
            inv_retail += p.current_stock * p.selling_price
            if p.current_stock <= 0:
                out_of_stock += 1
            elif p.current_stock <= p.min_stock_threshold:
                critical_stock += 1

        # Pending customer credit
        credit_stats = (
            self.db.query(
                func.coalesce(func.sum(Customer.outstanding_balance), 0.0).label("total_credit"),
                func.count(Customer.id).label("overdue_count"),
            )
            .filter(Customer.outstanding_balance > 0)
            .first()
        )
        pending_credit = float(credit_stats.total_credit) if credit_stats else 0.0

        # Overdue customers (balance > credit limit or balance > 0 with sales > 15 days ago)
        overdue_customers = (
            self.db.query(Customer)
            .filter(Customer.outstanding_balance > Customer.credit_limit)
            .count()
        )

        # Upcoming purchases
        upcoming_po = (
            self.db.query(
                func.count(Purchase.id).label("po_count"),
                func.coalesce(func.sum(Purchase.total_amount), 0.0).label("po_value"),
            )
            .filter(Purchase.status.in_(["ORDERED", "PENDING"]))
            .first()
        )
        upcoming_count = int(upcoming_po.po_count) if upcoming_po else 0
        upcoming_val = float(upcoming_po.po_value) if upcoming_po else 0.0

        return DashboardKPIs(
            today_revenue=round(today_rev, 2),
            today_sales_count=today_count,
            today_units_sold=int(today_units),
            today_gross_profit=round(today_prof, 2),
            today_gross_margin_pct=today_margin,
            current_inventory_cost_value=round(inv_cost, 2),
            current_inventory_retail_value=round(inv_retail, 2),
            critical_stock_count=critical_stock,
            out_of_stock_count=out_of_stock,
            pending_credit_total=round(pending_credit, 2),
            overdue_credit_customers_count=overdue_customers,
            upcoming_purchases_count=upcoming_count,
            upcoming_purchases_value=round(upcoming_val, 2),
        )

    def get_business_analytics(self, period_days: int = 30) -> BusinessAnalyticsOut:
        """Module 8: In-depth Business Analytics, ABC Analysis, and Inventory Turnover."""
        now = datetime.utcnow()
        start_date = now - timedelta(days=period_days)

        # 1. Total revenue, cost, profit
        totals = (
            self.db.query(
                func.coalesce(func.sum(Sale.total_amount), 0.0).label("tot_rev"),
                func.coalesce(func.sum(Sale.total_cost), 0.0).label("tot_cost"),
                func.coalesce(func.sum(Sale.gross_profit), 0.0).label("tot_profit"),
            )
            .filter(Sale.timestamp >= start_date)
            .first()
        )
        tot_rev = float(totals.tot_rev) if totals else 0.0
        tot_cost = float(totals.tot_cost) if totals else 0.0
        tot_profit = float(totals.tot_profit) if totals else 0.0
        overall_margin = round((tot_profit / tot_rev * 100.0), 1) if tot_rev > 0 else 0.0

        # Current inventory cost value
        current_inv_val = (
            self.db.query(func.coalesce(func.sum(Product.current_stock * Product.cost_price), 1.0))
            .filter(Product.is_active == True)
            .scalar()
            or 1.0
        )

        # Inventory Turnover Ratio (annualized)
        annual_cogs = tot_cost * (365.0 / max(1, period_days))
        itr = round(annual_cogs / max(1.0, current_inv_val), 2)
        dsi = round(365.0 / itr, 1) if itr > 0 else 999.0

        # 2. Daily Trends
        daily_rows = (
            self.db.query(
                func.date(Sale.timestamp).label("d_date"),
                func.sum(Sale.total_amount).label("d_rev"),
                func.sum(Sale.total_cost).label("d_cost"),
                func.sum(Sale.gross_profit).label("d_prof"),
                func.count(Sale.id).label("d_count"),
            )
            .filter(Sale.timestamp >= start_date)
            .group_by(func.date(Sale.timestamp))
            .order_by(func.date(Sale.timestamp))
            .all()
        )

        daily_trends = [
            DailyTrendPoint(
                date=str(r.d_date),
                revenue=round(float(r.d_rev), 2),
                cost=round(float(r.d_cost), 2),
                profit=round(float(r.d_prof), 2),
                order_count=int(r.d_count),
            )
            for r in daily_rows
        ]

        # 3. ABC Classification (Pareto 80/15/5 on 30-day revenue)
        prod_sales = (
            self.db.query(
                Product.id,
                Product.name,
                Product.sku,
                Category.name.label("category_name"),
                func.coalesce(func.sum(SaleItem.quantity), 0).label("units_sold"),
                func.coalesce(func.sum(SaleItem.total_price), 0.0).label("revenue"),
                func.coalesce(func.sum(SaleItem.total_price - (SaleItem.quantity * SaleItem.unit_cost_price)), 0.0).label("profit"),
            )
            .join(Category, Product.category_id == Category.id)
            .outerjoin(
                SaleItem,
                (Product.id == SaleItem.product_id),
            )
            .outerjoin(
                Sale,
                (SaleItem.sale_id == Sale.id) & (Sale.timestamp >= start_date),
            )
            .group_by(Product.id)
            .all()
        )

        sorted_prods = sorted(prod_sales, key=lambda x: float(x.revenue), reverse=True)
        total_p_rev = sum(float(x.revenue) for x in sorted_prods) or 1.0

        abc_list: List[ABCItem] = []
        running_pct = 0.0

        for p in sorted_prods:
            rev = float(p.revenue)
            share_pct = round((rev / total_p_rev) * 100.0, 2)
            running_pct = round(running_pct + share_pct, 2)

            if running_pct <= 80.0 or len(abc_list) < 3:
                classification = "A"
            elif running_pct <= 95.0:
                classification = "B"
            else:
                classification = "C"

            abc_list.append(
                ABCItem(
                    product_id=p.id,
                    name=p.name,
                    sku=p.sku,
                    category=p.category_name,
                    units_sold_30d=int(p.units_sold),
                    revenue_30d=round(rev, 2),
                    profit_30d=round(float(p.profit), 2),
                    revenue_share_pct=share_pct,
                    cumulative_share_pct=min(100.0, running_pct),
                    classification=classification,
                )
            )

        # 4. Category Gross Margin
        cat_rows = (
            self.db.query(
                Category.id,
                Category.name,
                func.coalesce(func.sum(SaleItem.total_price), 0.0).label("cat_rev"),
                func.coalesce(func.sum(SaleItem.quantity * SaleItem.unit_cost_price), 0.0).label("cat_cost"),
            )
            .join(Product, Category.id == Product.category_id)
            .join(SaleItem, Product.id == SaleItem.product_id)
            .join(Sale, SaleItem.sale_id == Sale.id)
            .filter(Sale.timestamp >= start_date)
            .group_by(Category.id)
            .all()
        )

        cat_margins = []
        for cr in cat_rows:
            crev = float(cr.cat_rev)
            ccost = float(cr.cat_cost)
            cprof = crev - ccost
            cmargin = round((cprof / crev * 100.0), 1) if crev > 0 else 0.0
            cat_margins.append(
                CategoryMargin(
                    category_id=cr.id,
                    category_name=cr.name,
                    revenue_30d=round(crev, 2),
                    cost_30d=round(ccost, 2),
                    profit_30d=round(cprof, 2),
                    margin_pct=cmargin,
                )
            )

        top_selling = [
            {"id": x.product_id, "name": x.name, "units": x.units_sold_30d, "revenue": x.revenue_30d}
            for x in abc_list[:5]
        ]
        slow_moving = [
            {"id": x.product_id, "name": x.name, "units": x.units_sold_30d, "revenue": x.revenue_30d}
            for x in abc_list[-5:]
        ]

        return BusinessAnalyticsOut(
            period_days=period_days,
            total_revenue=round(tot_rev, 2),
            total_cost=round(tot_cost, 2),
            total_gross_profit=round(tot_profit, 2),
            overall_gross_margin_pct=overall_margin,
            inventory_turnover_ratio=itr,
            days_sales_in_inventory=dsi,
            daily_trends=daily_trends,
            abc_classification=abc_list,
            category_margins=cat_margins,
            top_selling_products=top_selling,
            slow_moving_products=slow_moving,
        )
