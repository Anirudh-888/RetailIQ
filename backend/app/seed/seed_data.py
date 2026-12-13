import random
from datetime import datetime, timedelta
from app.database import SessionLocal, engine, Base
from app.models import (
    Category,
    Product,
    Supplier,
    ProductSupplier,
    Customer,
    CreditTransaction,
    Sale,
    SaleItem,
    Purchase,
    PurchaseItem,
    StockMovement,
)


def seed_database():
    """Populates SQLite database with realistic retail data forkirana / grocery store."""
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    random.seed(42)  # Deterministic seed for reproducible testing

    try:
        print("[*] Seeding Categories...")
        categories_data = [
            ("Dairy & Cold Storage", "Milk, yogurt, butter, and perishable daily essentials"),
            ("Staples & Grains", "Flour, rice, pulses, sugar, salt, and daily cooking staples"),
            ("Cooking Oils & Ghee", "Vegetable oils, mustard oil, sunflower oil, and pure ghee"),
            ("Snacks & Instant Foods", "Biscuits, instant noodles, chips, and confectionery"),
            ("Beverages & Tea", "Tea leaves, coffee, and powdered beverage mixes"),
            ("Personal & Home Care", "Soaps, detergents, oral hygiene, and cleaning products"),
        ]
        categories = {}
        for name, desc in categories_data:
            c = Category(name=name, description=desc)
            db.add(c)
            categories[name] = c
        db.commit()

        print("[*] Seeding Suppliers...")
        suppliers_data = [
            {
                "name": "Amul & Dairy Express Ltd",
                "contact_person": "Vipin Mehta",
                "phone": "+91-9810012345",
                "email": "orders@amuldairyexpress.com",
                "address": "Plot 12, Industrial Area, Sector 5",
                "reliability_score": 94.5,
                "default_lead_time_days": 1,
                "payment_terms": "Net 7",
            },
            {
                "name": "Metro Mega Wholesale Depot",
                "contact_person": "Rajeev Bansal",
                "phone": "+91-9820056789",
                "email": "sales@metromega.in",
                "address": "Ring Road Logistics Park, Godown 4",
                "reliability_score": 88.0,
                "default_lead_time_days": 3,
                "payment_terms": "Net 15",
            },
            {
                "name": "Apex FMCG Direct Distributors",
                "contact_person": "Sunil Chawla",
                "phone": "+91-9830098765",
                "email": "support@apexfmcg.com",
                "address": "Trade Hub, Block B-14",
                "reliability_score": 91.0,
                "default_lead_time_days": 2,
                "payment_terms": "Net 7",
            },
            {
                "name": "QuickSupply Local Wholesalers",
                "contact_person": "Anil Agarwal",
                "phone": "+91-9840034567",
                "email": "orders@quicksupplylocal.com",
                "address": "Main Mandi Road, Shop 88",
                "reliability_score": 79.5,
                "default_lead_time_days": 1,
                "payment_terms": "Cash on Delivery",
            },
        ]
        suppliers = []
        for s_data in suppliers_data:
            s = Supplier(**s_data)
            db.add(s)
            suppliers.append(s)
        db.commit()

        print("[*] Seeding Products...")
        # (sku, name, category_name, unit, cost_price, selling_price, target_stock, min_stock, base_daily_demand)
        products_meta = [
            ("PRD-MILK-500", "Fresh Cow Milk 500ml", "Dairy & Cold Storage", "pkt", 26.0, 30.0, 18, 25, 38.0),
            ("PRD-CURD-400", "Fresh Dahi / Curd 400g", "Dairy & Cold Storage", "cup", 32.0, 40.0, 14, 15, 18.0),
            ("PRD-EGG-06", "Farm Fresh White Eggs (6 pack)", "Dairy & Cold Storage", "box", 42.0, 52.0, 12, 10, 12.0),
            ("PRD-ATTA-5KG", "Chakki Fresh Atta 5kg", "Staples & Grains", "bag", 215.0, 250.0, 6, 12, 14.0),
            ("PRD-RICE-BAS", "Premium Basmati Rice 1kg", "Staples & Grains", "kg", 88.0, 115.0, 32, 20, 9.0),
            ("PRD-DAL-TOOR", "Toor Dal (Pigeon Pea) 1kg", "Staples & Grains", "kg", 138.0, 165.0, 24, 15, 11.0),
            ("PRD-SUGAR-1KG", "Refined White Sugar 1kg", "Staples & Grains", "kg", 41.0, 48.0, 45, 25, 22.0),
            ("PRD-SALT-1KG", "Iodized Table Salt 1kg", "Staples & Grains", "pkt", 21.0, 28.0, 35, 15, 10.0),
            ("PRD-OIL-SUN-1L", "Refined Sunflower Oil 1L", "Cooking Oils & Ghee", "pouch", 112.0, 135.0, 18, 15, 16.0),
            ("PRD-OIL-MUS-1L", "Cold Pressed Mustard Oil 1L", "Cooking Oils & Ghee", "bottle", 125.0, 150.0, 22, 12, 8.0),
            ("PRD-GHEE-500", "Pure Desi Cow Ghee 500ml", "Cooking Oils & Ghee", "jar", 310.0, 380.0, 8, 6, 4.0),
            ("PRD-NOODLE-MAG", "Maggi 2-Minute Noodles 4-Pack", "Snacks & Instant Foods", "pack", 52.0, 62.0, 28, 20, 25.0),
            ("PRD-BISC-PARLE", "Parle-G Glucose Biscuits 250g", "Snacks & Instant Foods", "pkt", 24.0, 30.0, 50, 30, 32.0),
            ("PRD-BISC-GDAY", "Good Day Butter Cookies 200g", "Snacks & Instant Foods", "pkt", 34.0, 45.0, 36, 18, 19.0),
            ("PRD-CHIPS-LAY", "Classic Salted Potato Chips 90g", "Snacks & Instant Foods", "bag", 28.0, 38.0, 22, 15, 14.0),
            ("PRD-TEA-CTC", "Gold CTC Tea 500g", "Beverages & Tea", "pkt", 170.0, 220.0, 19, 12, 7.0),
            ("PRD-COFFEE-100", "Instant Coffee Granules 100g", "Beverages & Tea", "jar", 195.0, 250.0, 11, 8, 4.5),
            ("PRD-SOAP-LIFE", "Antibacterial Bath Soap 4x100g", "Personal & Home Care", "pack", 92.0, 118.0, 16, 10, 6.0),
            ("PRD-PASTE-COL", "Dental Fresh Toothpaste 150g", "Personal & Home Care", "tube", 75.0, 96.0, 18, 10, 5.0),
            ("PRD-SAFFRON-1G", "Kashmiri Pure Saffron 1g", "Staples & Grains", "box", 280.0, 390.0, 7, 3, 0.05),  # Dead stock item!
        ]

        products = []
        product_demands = {}

        for sku, name, cat_name, unit, cost, sell, cur_stk, min_stk, base_dem in products_meta:
            p = Product(
                sku=sku,
                name=name,
                category_id=categories[cat_name].id,
                unit=unit,
                cost_price=cost,
                selling_price=sell,
                current_stock=cur_stk,
                min_stock_threshold=min_stk,
                max_stock_threshold=cur_stk * 4,
                is_active=True,
            )
            db.add(p)
            products.append(p)
            product_demands[sku] = base_dem
        db.commit()

        print("[*] Seeding Supplier Catalogs...")
        # Link products to 2-3 suppliers with realistic trade-offs
        for p in products:
            # Supplier 1: Amul / Dairy or Apex (fast, high reliability, standard cost)
            # Supplier 2: Metro Wholesale (cheaper, higher MOQ, longer lead time)
            # Supplier 4: QuickSupply (urgent, slightly higher price, fast lead time, low MOQ)
            if "Dairy" in p.category.name:
                s_fast = suppliers[0]  # Amul
                s_bulk = suppliers[1]  # Metro
                s_urgent = suppliers[3]  # QuickSupply
            elif "Staples" in p.category.name or "Cooking" in p.category.name:
                s_fast = suppliers[2]  # Apex
                s_bulk = suppliers[1]  # Metro
                s_urgent = suppliers[3]  # QuickSupply
            else:
                s_fast = suppliers[2]  # Apex
                s_bulk = suppliers[1]  # Metro
                s_urgent = suppliers[3]  # QuickSupply

            # Preferred fast distributor
            db.add(ProductSupplier(
                product_id=p.id,
                supplier_id=s_fast.id,
                unit_price=p.cost_price,
                moq=15 if p.cost_price < 100 else 5,
                lead_time_days=s_fast.default_lead_time_days,
                is_preferred=True,
            ))

            # Bulk discount distributor (lower unit cost by 4-7%, but higher MOQ & 3 day lead time)
            bulk_price = round(p.cost_price * 0.95, 2)
            db.add(ProductSupplier(
                product_id=p.id,
                supplier_id=s_bulk.id,
                unit_price=bulk_price,
                moq=40 if p.cost_price < 100 else 15,
                lead_time_days=s_bulk.default_lead_time_days,
                is_preferred=False,
            ))

            # Quick local distributor (2-4% higher price, lead time 1 day, small MOQ = 5)
            urgent_price = round(p.cost_price * 1.03, 2)
            db.add(ProductSupplier(
                product_id=p.id,
                supplier_id=s_urgent.id,
                unit_price=urgent_price,
                moq=5 if p.cost_price < 100 else 2,
                lead_time_days=s_urgent.default_lead_time_days,
                is_preferred=False,
            ))
        db.commit()

        print("[*] Seeding Customers...")
        customers_data = [
            ("Ramesh Sharma", "+91-9876543210", "Flat 302, Green Acres Apt", 5000.0, 3420.0),
            ("Sunita Verma", "+91-9811223344", "House 45, Sector 12", 4000.0, 1150.0),
            ("Amitabh Patel", "+91-9899001122", "B-8, Shanti Vihar", 6000.0, 6450.0),  # Limit exceeded!
            ("Deepak Singhania", "+91-9711556677", "Shop 4, Market Complex", 3500.0, 890.0),
            ("Pooja Malhotra", "+91-9955443322", "Villa 12, Palm Meadows", 5000.0, 0.0),  # Fully paid
        ]
        customers = []
        for name, phone, addr, limit, outstand in customers_data:
            c = Customer(
                name=name,
                phone=phone,
                address=addr,
                credit_limit=limit,
                outstanding_balance=outstand,
            )
            db.add(c)
            customers.append(c)
        db.commit()

        # Seed credit ledger transactions for customers
        now = datetime.utcnow()
        for c in customers:
            if c.outstanding_balance > 0:
                # Add credit purchase 12 days ago
                t1 = CreditTransaction(
                    customer_id=c.id,
                    transaction_type="CREDIT_SALE",
                    amount=c.outstanding_balance + 800.0,
                    balance_after=c.outstanding_balance + 800.0,
                    reference_id=f"INV-CREDIT-{c.id}-01",
                    notes="Weekly groceries on credit",
                    timestamp=now - timedelta(days=12),
                )
                db.add(t1)
                # Add partial repayment 4 days ago
                t2 = CreditTransaction(
                    customer_id=c.id,
                    transaction_type="PAYMENT",
                    amount=800.0,
                    balance_after=c.outstanding_balance,
                    reference_id=f"PAY-REC-{c.id}-01",
                    payment_mode="UPI",
                    notes="UPI repayment by customer",
                    timestamp=now - timedelta(days=4),
                )
                db.add(t2)
        db.commit()

        print("[*] Seeding 90 Days of Historical Daily Sales & Purchases...")
        # Generate 90 days of transactions up to today
        # Weekends have higher sales multiplier (1.3x)
        # Saffron has 0 sales in last 45 days (Dead stock demonstration)
        start_date = now - timedelta(days=90)
        invoice_counter = 1000

        for day_offset in range(91):
            curr_date = start_date + timedelta(days=day_offset)
            is_weekend = curr_date.weekday() in (5, 6)
            day_multiplier = 1.35 if is_weekend else 1.0

            # Daily sales orders (between 8 and 18 orders per day)
            num_orders = int(random.uniform(9, 16) * (1.2 if is_weekend else 0.95))

            for order_idx in range(num_orders):
                invoice_counter += 1
                inv_no = f"INV-2026-{invoice_counter}"
                pay_method = random.choices(["UPI", "CASH", "CARD", "CREDIT"], weights=[0.48, 0.38, 0.08, 0.06])[0]
                cust = random.choice(customers[:4]) if pay_method == "CREDIT" else None

                # Pick 1 to 4 items in this order
                num_items = random.choices([1, 2, 3, 4], weights=[0.45, 0.35, 0.15, 0.05])[0]
                sampled_products = random.sample(products, num_items)

                order_total = 0.0
                order_cost = 0.0
                sale_items = []

                for prod in sampled_products:
                    base_dem = product_demands[prod.sku]
                    
                    # Saffron dead stock rule: no sales in last 45 days
                    if prod.sku == "PRD-SAFFRON-1G" and day_offset > 45:
                        continue

                    # Average item qty in single order
                    if base_dem >= 20:
                        qty = random.choices([1, 2, 3], weights=[0.5, 0.35, 0.15])[0]
                    elif base_dem >= 10:
                        qty = random.choices([1, 2], weights=[0.75, 0.25])[0]
                    elif base_dem > 0:
                        qty = 1
                    else:
                        continue

                    item_sell_price = prod.selling_price
                    item_cost_price = prod.cost_price
                    item_total = round(item_sell_price * qty, 2)
                    cost_total = round(item_cost_price * qty, 2)

                    order_total += item_total
                    order_cost += cost_total

                    sale_items.append(SaleItem(
                        product_id=prod.id,
                        quantity=qty,
                        unit_cost_price=item_cost_price,
                        unit_selling_price=item_sell_price,
                        total_price=item_total,
                    ))

                if not sale_items:
                    continue

                order_profit = round(order_total - order_cost, 2)
                sale = Sale(
                    invoice_no=inv_no,
                    customer_id=cust.id if cust else None,
                    payment_method=pay_method,
                    total_amount=round(order_total, 2),
                    total_cost=round(order_cost, 2),
                    gross_profit=order_profit,
                    timestamp=curr_date + timedelta(hours=random.randint(8, 21), minutes=random.randint(0, 59)),
                )
                db.add(sale)
                db.flush()

                for s_item in sale_items:
                    s_item.sale_id = sale.id
                    db.add(s_item)

            # Weekly purchase orders to replenish stock historically
            if day_offset % 7 == 0 and day_offset < 85:
                po_num = f"PO-2026-{100 + day_offset}"
                supplier = random.choice(suppliers[:3])
                po_items = []
                po_total = 0.0

                for prod in random.sample(products, 5):
                    if prod.sku == "PRD-SAFFRON-1G":
                        continue
                    restock_qty = int(product_demands[prod.sku] * 7)
                    if restock_qty <= 0:
                        continue
                    unit_p = prod.cost_price
                    line_tot = round(unit_p * restock_qty, 2)
                    po_total += line_tot
                    po_items.append(PurchaseItem(
                        product_id=prod.id,
                        quantity=restock_qty,
                        unit_price=unit_p,
                        total_price=line_tot,
                    ))

                if po_items:
                    purchase = Purchase(
                        po_number=po_num,
                        supplier_id=supplier.id,
                        status="RECEIVED",
                        total_amount=round(po_total, 2),
                        order_date=curr_date,
                        received_date=curr_date + timedelta(days=supplier.default_lead_time_days),
                        notes="Routine stock replenishment",
                    )
                    db.add(purchase)
                    db.flush()
                    for p_item in po_items:
                        p_item.purchase_id = purchase.id
                        db.add(p_item)

        # Record recent stock movements to reflect current levels
        for p in products:
            db.add(StockMovement(
                product_id=p.id,
                change_quantity=p.current_stock,
                new_quantity=p.current_stock,
                movement_type="ADJUSTMENT",
                reference_id="INIT-AUDIT",
                notes="Physical audit opening balance",
                timestamp=now - timedelta(days=1),
            ))

        db.commit()
        print("[SUCCESS] RetailIQ Database successfully seeded with 90-day retail dataset!")

    except Exception as e:
        db.rollback()
        print(f"[ERROR] Error during seeding: {e}")
        raise e
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
