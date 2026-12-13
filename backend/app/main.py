import os
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from app.database import engine, Base
from app.routers import (
    dashboard,
    transactions,
    inventory,
    demand,
    procurement,
    credit,
    analytics,
    catalog,
    voice,
)
from app.routers.voice import warm_startup_phrases

# Ensure all database tables exist
Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Pre-warm core Kannada & English voice clips into memory + disk cache on startup
    asyncio.create_task(warm_startup_phrases())
    yield


app = FastAPI(
    title="RetailIQ API",
    description="Intelligent Inventory & Procurement Assistant for Small Retailers",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Module Routers
app.include_router(dashboard.router)
app.include_router(transactions.router)
app.include_router(inventory.router)
app.include_router(demand.router)
app.include_router(procurement.router)
app.include_router(credit.router)
app.include_router(analytics.router)
app.include_router(catalog.router)
app.include_router(voice.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "system": "RetailIQ",
        "version": "1.0.0",
        "modules": [
            "Module 1: Retailer Dashboard",
            "Module 2: Sales & Purchase Recording",
            "Module 3: Inventory Engine",
            "Module 4: Demand Analysis Engine",
            "Module 5: Procurement Recommendation Engine",
            "Module 6: Supplier Comparison",
            "Module 7: Credit Management",
            "Module 8: Business Analytics",
        ],
    }


# Static frontend mounting if present
STATIC_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "static")
ASSETS_DIR = os.path.join(STATIC_DIR, "assets")
if os.path.exists(ASSETS_DIR):
    app.mount("/assets", StaticFiles(directory=ASSETS_DIR), name="assets")
if os.path.exists(STATIC_DIR):
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

    @app.get("/")
    def serve_frontend_root():
        index_file = os.path.join(STATIC_DIR, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file)
        return {"message": "RetailIQ API is running. Visit /docs for Swagger API documentation."}

    @app.get("/munim-agent.jpg")
    def serve_munim_agent_image():
        img_file = os.path.join(STATIC_DIR, "munim-agent.jpg")
        if os.path.exists(img_file):
            return FileResponse(img_file)
        return {"error": "Agent image not found"}
else:
    @app.get("/")
    def root():
        return {
            "message": "RetailIQ API is running.",
            "documentation": "/docs",
            "health": "/api/health",
        }
