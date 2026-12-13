from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Product, Category, Supplier, ProductSupplier
from app.schemas.product import ProductOut, CategoryOut
from app.schemas.supplier import SupplierOut, ProductSupplierOut

router = APIRouter(prefix="/api/catalog", tags=["Product & Supplier Catalog"])


@router.get("/products", response_model=List[ProductOut])
def get_products(db: Session = Depends(get_db)):
    """Lists all active products with current inventory and pricing."""
    return db.query(Product).filter(Product.is_active == True).order_by(Product.name).all()


@router.get("/categories", response_model=List[CategoryOut])
def get_categories(db: Session = Depends(get_db)):
    """Lists product categories."""
    return db.query(Category).order_by(Category.name).all()


@router.get("/suppliers", response_model=List[SupplierOut])
def get_suppliers(db: Session = Depends(get_db)):
    """Lists registered suppliers with reliability scores and lead times."""
    return db.query(Supplier).filter(Supplier.is_active == True).order_by(Supplier.name).all()


@router.get("/product-suppliers/{product_id}", response_model=List[ProductSupplierOut])
def get_product_suppliers(product_id: int, db: Session = Depends(get_db)):
    """Lists supplier pricing, MOQs, and lead times for a specific product."""
    return (
        db.query(ProductSupplier)
        .filter(ProductSupplier.product_id == product_id)
        .all()
    )
