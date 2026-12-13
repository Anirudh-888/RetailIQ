from typing import List, Dict, Optional, Any
from pydantic import BaseModel


class DemandDataPoint(BaseModel):
    date: str
    actual_quantity: float


class ModelForecastResult(BaseModel):
    model_name: str  # "Simple Moving Average (SMA-7)", "Weighted Moving Average (WMA)", "Exponential Smoothing", "Linear Regression ML", "Random Forest ML"
    model_type: str  # "BASELINE_STATISTICAL" vs "MACHINE_LEARNING"
    predicted_next_day: float
    forecast_7d_total: float
    forecast_curve: List[float]  # next 7 days daily forecast
    mae: float  # Mean Absolute Error
    rmse: float  # Root Mean Squared Error
    mape: float  # Mean Absolute Percentage Error (%)
    is_best_model: bool = False


class DemandAnalysisOut(BaseModel):
    product_id: int
    product_name: str
    sku: str
    history_days_analyzed: int
    daily_history: List[DemandDataPoint]
    models: List[ModelForecastResult]
    recommended_model: str
    recommended_daily_demand: float
    demand_trend: str  # "UPWARD", "STABLE", "DOWNWARD"
    volatility_std: float  # Daily standard deviation of demand
