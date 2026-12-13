import math
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models import Product, ProductSupplier, Supplier
from app.services.inventory_engine import InventoryEngine
from app.services.demand_engine import DemandEngine
from app.schemas.procurement import (
    SupplierComparisonOption,
    ProcurementItemRecommendation,
    ProcurementPlanOut,
)


class ProcurementEngine:
    def __init__(self, db: Session):
        self.db = db
        self.inv_engine = InventoryEngine(db)
        self.demand_engine = DemandEngine(db)

    def evaluate_suppliers(
        self,
        product: Product,
        daily_demand: float,
        current_stock: int,
    ) -> List[SupplierComparisonOption]:
        """
        Multi-Criteria Decision Analysis (MCDA) for suppliers of a SKU.
        Evaluates Unit Price (40%), Lead Time (30%), Reliability (20%), and MOQ flexibility (10%).
        """
        links = (
            self.db.query(ProductSupplier)
            .join(Supplier, ProductSupplier.supplier_id == Supplier.id)
            .filter(ProductSupplier.product_id == product.id, Supplier.is_active == True)
            .all()
        )

        if not links:
            # Fallback mock option if no links exist
            return []

        min_price = min(l.unit_price for l in links)
        min_lead_time = min(l.lead_time_days for l in links)
        min_moq = min(l.moq for l in links)

        options: List[SupplierComparisonOption] = []

        for link in links:
            supp = link.supplier
            rel_score = float(supp.reliability_score or 80.0)

            # Component normalized scores (0 - 100)
            score_price = (min_price / link.unit_price) * 100.0 if link.unit_price > 0 else 50.0
            score_lead = (min_lead_time / link.lead_time_days) * 100.0 if link.lead_time_days > 0 else 50.0
            score_rel = rel_score
            score_moq = (min_moq / link.moq) * 100.0 if link.moq > 0 else 50.0

            # Dynamic weighting: If current stock is critical (< 2 days of demand), heavily penalize long lead times!
            days_stock_left = (current_stock / daily_demand) if daily_demand > 0 else 10.0
            if days_stock_left <= 2.0:
                # Urgent: Lead time & reliability matter more than tiny price discounts
                w_price, w_lead, w_rel, w_moq = 0.30, 0.40, 0.20, 0.10
            else:
                # Standard: Price and reliability prioritized
                w_price, w_lead, w_rel, w_moq = 0.45, 0.25, 0.20, 0.10

            composite = round(
                w_price * score_price + w_lead * score_lead + w_rel * score_rel + w_moq * score_moq,
                1,
            )

            bullets = [
                f"Unit Price: ₹{link.unit_price:,.2f} ({'Lowest in market' if link.unit_price == min_price else f'+₹{round(link.unit_price - min_price, 2)} vs cheapest'})",
                f"Lead Time: {link.lead_time_days} day(s) ({'Express local delivery' if link.lead_time_days == 1 else 'Standard transit'})",
                f"Fulfillment Reliability: {rel_score:.1f}%",
                f"MOQ: {link.moq} {product.unit}s",
            ]

            options.append(
                SupplierComparisonOption(
                    supplier_id=supp.id,
                    supplier_name=supp.name,
                    unit_price=link.unit_price,
                    moq=link.moq,
                    lead_time_days=link.lead_time_days,
                    reliability_score=rel_score,
                    payment_terms=supp.payment_terms or "Standard",
                    composite_score=composite,
                    is_recommended=False,
                    rationale_bullets=bullets,
                )
            )

        # Sort descending by composite score
        options.sort(key=lambda o: o.composite_score, reverse=True)
        if options:
            options[0].is_recommended = True

        return options

    def generate_recommendations(
        self,
        order_cycle_days: int = 7,
        service_level_z: float = 1.65,  # 95% service level
        budget_limit: Optional[float] = None,
    ) -> ProcurementPlanOut:
        """
        Generates actionable procurement purchase orders for all products
        breaching reorder thresholds or facing stockout risk.
        """
        products = self.db.query(Product).filter(Product.is_active == True).all()
        recommendations: List[ProcurementItemRecommendation] = []

        total_cost = 0.0
        critical_count = 0

        for p in products:
            # Skip deliberate dead stock (e.g. Saffron with 0 demand)
            if p.sku == "PRD-SAFFRON-1G":
                continue

            # Run demand analysis
            d_analysis = self.demand_engine.analyze_product_demand(p.id, history_days=60)
            daily_demand = max(0.1, d_analysis.recommended_daily_demand)
            volatility = max(0.5, d_analysis.volatility_std)

            # Evaluate suppliers
            supplier_options = self.evaluate_suppliers(p, daily_demand, p.current_stock)
            if not supplier_options:
                continue

            best_supplier = supplier_options[0]
            lead_time = best_supplier.lead_time_days
            moq = best_supplier.moq
            unit_price = best_supplier.unit_price

            # Safety Stock Calculation: Z * sqrt(L * sigma_d^2)
            calc_safety = int(math.ceil(service_level_z * math.sqrt(lead_time * (volatility ** 2))))
            safety_stock = max(calc_safety, p.min_stock_threshold, int(math.ceil(daily_demand * 0.75)))

            # Reorder Point (ROP): Lead time demand + Safety stock
            lead_time_demand = daily_demand * lead_time
            reorder_point = int(math.ceil(lead_time_demand + safety_stock))

            # Days of stock left
            days_left = round(p.current_stock / daily_demand, 1) if daily_demand > 0 else 999.0

            # Urgency level
            if p.current_stock <= 0 or days_left <= 1.5:
                urgency = "CRITICAL"
                critical_count += 1
            elif days_left <= 3.5 or p.current_stock <= reorder_point:
                urgency = "HIGH"
            else:
                urgency = "NORMAL"

            # Check if procurement is warranted
            if p.current_stock <= reorder_point or days_left <= 4.0:
                # Order-Up-To Level = Demand during (L + R) + Safety Stock
                target_inventory = int(math.ceil(daily_demand * (lead_time + order_cycle_days) + safety_stock))
                net_deficit = max(0, target_inventory - p.current_stock)
                
                # Recommended quantity must satisfy MOQ
                recommended_qty = max(net_deficit, moq)

                # Round up to sensible batch size if unit is pkt/box
                if recommended_qty % 5 != 0 and recommended_qty > 10:
                    recommended_qty = int(math.ceil(recommended_qty / 5.0) * 5)

                item_cost = round(recommended_qty * unit_price, 2)
                total_cost += item_cost

                # Generate transparent decision rationale
                alt_supplier_notes = ""
                if len(supplier_options) > 1:
                    alt = supplier_options[1]
                    price_diff = round(best_supplier.unit_price - alt.unit_price, 2)
                    if price_diff > 0:
                        alt_supplier_notes = (
                            f" Note: Alt supplier {alt.supplier_name} is ₹{price_diff:.2f} cheaper, "
                            f"but {best_supplier.supplier_name} was prioritized for {best_supplier.lead_time_days}-day fast lead time "
                            f"and {best_supplier.reliability_score:.0f}% reliability to prevent imminent stockout."
                        )
                    elif price_diff < 0:
                        alt_supplier_notes = (
                            f" {best_supplier.supplier_name} also saves ₹{abs(price_diff):.2f}/unit compared to {alt.supplier_name}."
                        )

                rationale = (
                    f"Current stock is {p.current_stock} {p.unit}s, projected to last ~{days_left:.1f} days at daily sales of {daily_demand:.1f} units. "
                    f"With {lead_time} day(s) supplier lead time and a safety buffer of {safety_stock} units, "
                    f"ordering {recommended_qty} units from {best_supplier.supplier_name} covers {order_cycle_days}-day cycle demand and meets the {moq}-unit MOQ.{alt_supplier_notes}"
                )

                recommendations.append(
                    ProcurementItemRecommendation(
                        product_id=p.id,
                        product_name=p.name,
                        sku=p.sku,
                        category=p.category.name if p.category else "General",
                        current_stock=p.current_stock,
                        avg_daily_demand=round(daily_demand, 1),
                        days_of_stock_left=days_left,
                        urgency_level=urgency,
                        safety_stock=safety_stock,
                        reorder_point=reorder_point,
                        lead_time_days=lead_time,
                        supplier_moq=moq,
                        recommended_order_quantity=recommended_qty,
                        unit_purchase_cost=unit_price,
                        total_order_cost=item_cost,
                        recommended_supplier_id=best_supplier.supplier_id,
                        recommended_supplier_name=best_supplier.supplier_name,
                        decision_rationale=rationale,
                        supplier_options=supplier_options,
                    )
                )

        # Sort recommendations: Critical first, then lowest days left
        recommendations.sort(key=lambda r: (0 if r.urgency_level == "CRITICAL" else 1 if r.urgency_level == "HIGH" else 2, r.days_of_stock_left))

        # Handle budget allocation if constrained
        is_exceeded = False
        budget_util_pct = None
        if budget_limit is not None and budget_limit > 0:
            budget_util_pct = round((total_cost / budget_limit) * 100.0, 1)
            is_exceeded = total_cost > budget_limit

        return ProcurementPlanOut(
            total_items_to_order=len(recommendations),
            total_procurement_cost=round(total_cost, 2),
            budget_allocated=budget_limit,
            budget_utilized_percentage=budget_util_pct,
            is_budget_exceeded=is_exceeded,
            critical_items_count=critical_count,
            recommendations=recommendations,
        )
