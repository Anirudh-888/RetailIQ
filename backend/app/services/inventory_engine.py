from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models import Product, Sale, SaleItem, StockMovement, Category
from app.schemas.inventory import StockRunwayItem, InventorySummary


class InventoryEngine:
    def __init__(self, db: Session):
        self.db = db

    def get_product_stock_runway(self, product_id: int, lookback_days: int = 30) -> Optional[StockRunwayItem]:
        """Calculates runway analysis and velocity classification for a single SKU."""
        product = self.db.query(Product).filter(Product.id == product_id).first()
        if not product:
            return None

        now = datetime.utcnow()
        cutoff_date = now - timedelta(days=lookback_days)

        # Total units sold in the lookback window
        sold_stats = (
            self.db.query(
                func.coalesce(func.sum(SaleItem.quantity), 0).label("units_sold"),
                func.max(Sale.timestamp).label("last_sale_time"),
            )
            .join(Sale, SaleItem.sale_id == Sale.id)
            .filter(SaleItem.product_id == product.id, Sale.timestamp >= cutoff_date)
            .first()
        )

        units_sold = float(sold_stats.units_sold) if sold_stats else 0.0
        last_sale_time = sold_stats.last_sale_time if sold_stats else None

        # If no sales in lookback, find absolute last sale date
        if not last_sale_time:
            abs_last = (
                self.db.query(func.max(Sale.timestamp))
                .join(SaleItem, Sale.id == SaleItem.sale_id)
                .filter(SaleItem.product_id == product.id)
                .scalar()
            )
            last_sale_time = abs_last

        days_since_last_sale = (now - last_sale_time).days if last_sale_time else 999
        avg_daily_sales = round(units_sold / float(lookback_days), 2)

        # Days of Stock Left calculation
        if product.current_stock <= 0:
            days_of_stock_left = 0.0
            runway_status = "OUT_OF_STOCK"
        elif avg_daily_sales > 0:
            days_of_stock_left = round(product.current_stock / avg_daily_sales, 1)
            if days_of_stock_left <= 2.0:
                runway_status = "CRITICAL"
            elif days_of_stock_left <= 4.0:
                runway_status = "WARNING"
            elif days_of_stock_left <= 20.0:
                runway_status = "HEALTHY"
            else:
                runway_status = "OVERSTOCKED"
        else:
            days_of_stock_left = 999.0
            runway_status = "DEAD_STOCK" if days_since_last_sale >= 30 else "SLOW_MOVING"

        # Velocity classification
        if days_since_last_sale >= 30 and product.current_stock > 0:
            velocity_category = "DEAD_STOCK"
        elif avg_daily_sales >= 15.0:
            velocity_category = "FAST_MOVING"
        elif avg_daily_sales >= 5.0:
            velocity_category = "MODERATE"
        else:
            velocity_category = "SLOW_MOVING"

        # Count stockout events in lookback period from StockMovement
        stockouts_count = (
            self.db.query(StockMovement)
            .filter(
                StockMovement.product_id == product.id,
                StockMovement.new_quantity == 0,
                StockMovement.timestamp >= cutoff_date,
            )
            .count()
        )

        cost_val = round(product.current_stock * product.cost_price, 2)
        retail_val = round(product.current_stock * product.selling_price, 2)

        return StockRunwayItem(
            product_id=product.id,
            sku=product.sku,
            name=product.name,
            category=product.category.name if product.category else "General",
            current_stock=product.current_stock,
            min_stock_threshold=product.min_stock_threshold,
            cost_price=product.cost_price,
            selling_price=product.selling_price,
            stock_value_cost=cost_val,
            stock_value_retail=retail_val,
            avg_daily_sales=avg_daily_sales,
            days_of_stock_left=days_of_stock_left,
            runway_status=runway_status,
            velocity_category=velocity_category,
            last_sold_date=last_sale_time.strftime("%Y-%m-%d %H:%M") if last_sale_time else "Never",
            days_since_last_sale=days_since_last_sale,
            stockout_count_30d=stockouts_count,
        )

    def get_inventory_summary(self, lookback_days: int = 30) -> InventorySummary:
        """Computes comprehensive inventory overview across all active products."""
        products = self.db.query(Product).filter(Product.is_active == True).all()

        items: List[StockRunwayItem] = []
        total_cost_val = 0.0
        total_retail_val = 0.0
        total_units = 0

        out_of_stock = 0
        critical = 0
        warning = 0
        healthy = 0
        dead_stock = 0
        fast_moving = 0
        slow_moving = 0

        for p in products:
            item = self.get_product_stock_runway(p.id, lookback_days=lookback_days)
            if not item:
                continue
            items.append(item)
            total_cost_val += item.stock_value_cost
            total_retail_val += item.stock_value_retail
            total_units += item.current_stock

            if item.runway_status == "OUT_OF_STOCK":
                out_of_stock += 1
            elif item.runway_status == "CRITICAL":
                critical += 1
            elif item.runway_status == "WARNING":
                warning += 1
            elif item.runway_status == "HEALTHY":
                healthy += 1

            if item.velocity_category == "DEAD_STOCK":
                dead_stock += 1
            elif item.velocity_category == "FAST_MOVING":
                fast_moving += 1
            elif item.velocity_category == "SLOW_MOVING":
                slow_moving += 1

        # Sort items by urgency (critical/out-of-stock first, then lowest days left)
        items.sort(key=lambda x: (0 if x.runway_status in ["OUT_OF_STOCK", "CRITICAL"] else 1, x.days_of_stock_left))

        return InventorySummary(
            total_skus=len(products),
            total_stock_units=total_units,
            total_inventory_cost_value=round(total_cost_val, 2),
            total_inventory_retail_value=round(total_retail_val, 2),
            potential_gross_profit=round(total_retail_val - total_cost_val, 2),
            out_of_stock_skus=out_of_stock,
            critical_stock_skus=critical,
            warning_stock_skus=warning,
            healthy_stock_skus=healthy,
            dead_stock_skus=dead_stock,
            fast_moving_skus=fast_moving,
            slow_moving_skus=slow_moving,
            items=items,
        )
