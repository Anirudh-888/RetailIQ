from datetime import datetime
from typing import List, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models import (
    Product,
    Customer,
    CreditTransaction,
    Sale,
    SaleItem,
    Purchase,
    PurchaseItem,
    StockMovement,
    Supplier,
)
from app.schemas.transaction import (
    SaleCreate,
    SaleOut,
    SaleItemOut,
    PurchaseCreate,
    PurchaseOut,
    PurchaseItemOut,
    StockAdjustmentCreate,
    StockMovementOut,
)


class TransactionService:
    def __init__(self, db: Session):
        self.db = db

    def record_sale(self, payload: SaleCreate) -> SaleOut:
        """
        Atomically records a sale transaction, deducts inventory,
        creates audit stock movements, and handles customer credit if applicable.
        """
        if not payload.items:
            raise HTTPException(status_code=400, detail="Sale must contain at least one item.")

        customer = None
        if payload.payment_method.upper() == "CREDIT":
            if not payload.customer_id:
                raise HTTPException(status_code=400, detail="Customer ID is required for credit transactions.")
            customer = self.db.query(Customer).filter(Customer.id == payload.customer_id).first()
            if not customer:
                raise HTTPException(status_code=404, detail="Customer not found.")

        # Compute invoice number
        count_sales = self.db.query(Sale).count()
        invoice_no = f"INV-{datetime.utcnow().strftime('%Y%m')}-{count_sales + 1001}"

        total_revenue = 0.0
        total_cogs = 0.0
        sale_items_to_create = []
        stock_movements_to_create = []

        for item_in in payload.items:
            product = self.db.query(Product).filter(Product.id == item_in.product_id).first()
            if not product:
                raise HTTPException(status_code=404, detail=f"Product ID {item_in.product_id} not found.")

            if product.current_stock < item_in.quantity:
                # Still allow transaction if retailer wants, but flag warning or handle
                pass  # In small retail, stock counts might be off by 1-2 units, but we deduct stock

            unit_sell = item_in.unit_selling_price if item_in.unit_selling_price is not None else product.selling_price
            unit_cost = product.cost_price
            line_revenue = round(unit_sell * item_in.quantity, 2)
            line_cogs = round(unit_cost * item_in.quantity, 2)

            total_revenue += line_revenue
            total_cogs += line_cogs

            # Decrement inventory
            product.current_stock -= item_in.quantity
            self.db.add(product)

            # Prepare sale item
            sale_items_to_create.append({
                "product": product,
                "quantity": item_in.quantity,
                "unit_cost_price": unit_cost,
                "unit_selling_price": unit_sell,
                "total_price": line_revenue,
            })

            # Prepare stock movement
            stock_movements_to_create.append(
                StockMovement(
                    product_id=product.id,
                    change_quantity=-item_in.quantity,
                    new_quantity=product.current_stock,
                    movement_type="SALE",
                    reference_id=invoice_no,
                    notes=f"Sold via {payload.payment_method}",
                    timestamp=payload.timestamp or datetime.utcnow(),
                )
            )

        # Handle customer credit balance limit
        if customer and payload.payment_method.upper() == "CREDIT":
            new_balance = customer.outstanding_balance + total_revenue
            customer.outstanding_balance = new_balance
            self.db.add(customer)

            credit_tx = CreditTransaction(
                customer_id=customer.id,
                transaction_type="CREDIT_SALE",
                amount=total_revenue,
                balance_after=new_balance,
                reference_id=invoice_no,
                payment_mode="CREDIT",
                notes=f"Credit sale for invoice {invoice_no}",
                timestamp=payload.timestamp or datetime.utcnow(),
            )
            self.db.add(credit_tx)

        # Create main Sale record
        sale = Sale(
            invoice_no=invoice_no,
            customer_id=payload.customer_id if payload.customer_id else None,
            payment_method=payload.payment_method.upper(),
            total_amount=round(total_revenue, 2),
            total_cost=round(total_cogs, 2),
            gross_profit=round(total_revenue - total_cogs, 2),
            timestamp=payload.timestamp or datetime.utcnow(),
        )
        self.db.add(sale)
        self.db.flush()

        for s_data in sale_items_to_create:
            s_item = SaleItem(
                sale_id=sale.id,
                product_id=s_data["product"].id,
                quantity=s_data["quantity"],
                unit_cost_price=s_data["unit_cost_price"],
                unit_selling_price=s_data["unit_selling_price"],
                total_price=s_data["total_price"],
            )
            self.db.add(s_item)

        for sm in stock_movements_to_create:
            self.db.add(sm)

        self.db.commit()
        self.db.refresh(sale)

        # Build response
        items_out = [
            SaleItemOut(
                id=item.id,
                product_id=item.product_id,
                product_name=item.product.name if item.product else "",
                product_sku=item.product.sku if item.product else "",
                quantity=item.quantity,
                unit_cost_price=item.unit_cost_price,
                unit_selling_price=item.unit_selling_price,
                total_price=item.total_price,
            )
            for item in sale.items
        ]

        return SaleOut(
            id=sale.id,
            invoice_no=sale.invoice_no,
            customer_id=sale.customer_id,
            customer_name=sale.customer.name if sale.customer else None,
            payment_method=sale.payment_method,
            total_amount=sale.total_amount,
            total_cost=sale.total_cost,
            gross_profit=sale.gross_profit,
            timestamp=sale.timestamp,
            items=items_out,
        )

    def record_purchase(self, payload: PurchaseCreate) -> PurchaseOut:
        """
        Atomically records a purchase order, increments inventory,
        and logs stock movement audit trails.
        """
        supplier = self.db.query(Supplier).filter(Supplier.id == payload.supplier_id).first()
        if not supplier:
            raise HTTPException(status_code=404, detail="Supplier not found.")

        count_purchases = self.db.query(Purchase).count()
        po_number = f"PO-{datetime.utcnow().strftime('%Y%m')}-{count_purchases + 101}"

        total_amount = 0.0
        purchase_items_to_create = []
        stock_movements_to_create = []

        for item_in in payload.items:
            product = self.db.query(Product).filter(Product.id == item_in.product_id).first()
            if not product:
                raise HTTPException(status_code=404, detail=f"Product ID {item_in.product_id} not found.")

            unit_cost = item_in.unit_price if item_in.unit_price is not None else product.cost_price
            line_cost = round(unit_cost * item_in.quantity, 2)
            total_amount += line_cost

            # If purchase is received, increment stock immediately
            if payload.status.upper() == "RECEIVED":
                product.current_stock += item_in.quantity
                self.db.add(product)

                stock_movements_to_create.append(
                    StockMovement(
                        product_id=product.id,
                        change_quantity=item_in.quantity,
                        new_quantity=product.current_stock,
                        movement_type="PURCHASE",
                        reference_id=po_number,
                        notes=f"Restocked from supplier: {supplier.name}",
                        timestamp=datetime.utcnow(),
                    )
                )

            purchase_items_to_create.append({
                "product": product,
                "quantity": item_in.quantity,
                "unit_price": unit_cost,
                "total_price": line_cost,
            })

        purchase = Purchase(
            po_number=po_number,
            supplier_id=supplier.id,
            status=payload.status.upper(),
            total_amount=round(total_amount, 2),
            order_date=payload.order_date or datetime.utcnow(),
            received_date=datetime.utcnow() if payload.status.upper() == "RECEIVED" else payload.expected_delivery_date,
            notes=payload.notes,
        )
        self.db.add(purchase)
        self.db.flush()

        for p_data in purchase_items_to_create:
            p_item = PurchaseItem(
                purchase_id=purchase.id,
                product_id=p_data["product"].id,
                quantity=p_data["quantity"],
                unit_price=p_data["unit_price"],
                total_price=p_data["total_price"],
            )
            self.db.add(p_item)

        for sm in stock_movements_to_create:
            self.db.add(sm)

        self.db.commit()
        self.db.refresh(purchase)

        items_out = [
            PurchaseItemOut(
                id=item.id,
                product_id=item.product_id,
                product_name=item.product.name if item.product else "",
                quantity=item.quantity,
                unit_price=item.unit_price,
                total_price=item.total_price,
            )
            for item in purchase.items
        ]

        return PurchaseOut(
            id=purchase.id,
            po_number=purchase.po_number,
            supplier_id=purchase.supplier_id,
            supplier_name=purchase.supplier.name if purchase.supplier else None,
            status=purchase.status,
            total_amount=purchase.total_amount,
            order_date=purchase.order_date,
            received_date=purchase.received_date,
            notes=purchase.notes,
            items=items_out,
        )

    def record_stock_adjustment(self, payload: StockAdjustmentCreate) -> StockMovementOut:
        """Manual adjustment for damages, returns, or physical count reconciliation."""
        product = self.db.query(Product).filter(Product.id == payload.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail="Product not found.")

        product.current_stock += payload.change_quantity
        if product.current_stock < 0:
            product.current_stock = 0

        self.db.add(product)

        movement = StockMovement(
            product_id=product.id,
            change_quantity=payload.change_quantity,
            new_quantity=product.current_stock,
            movement_type=payload.movement_type.upper(),
            reference_id="MANUAL-ADJUST",
            notes=payload.notes,
            timestamp=datetime.utcnow(),
        )
        self.db.add(movement)
        self.db.commit()
        self.db.refresh(movement)

        return StockMovementOut(
            id=movement.id,
            product_id=movement.product_id,
            product_name=product.name,
            change_quantity=movement.change_quantity,
            new_quantity=movement.new_quantity,
            movement_type=movement.movement_type,
            reference_id=movement.reference_id,
            notes=movement.notes,
            timestamp=movement.timestamp,
        )
