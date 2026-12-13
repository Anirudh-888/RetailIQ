import math
from datetime import datetime, timedelta
from typing import List, Dict, Any, Tuple
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session
from sqlalchemy import func
from sklearn.linear_model import Ridge
from sklearn.ensemble import RandomForestRegressor
from app.models import Product, Sale, SaleItem
from app.schemas.demand import DemandDataPoint, ModelForecastResult, DemandAnalysisOut


class DemandEngine:
    def __init__(self, db: Session):
        self.db = db

    def get_daily_demand_series(self, product_id: int, days: int = 90) -> pd.DataFrame:
        """
        Extracts contiguous daily sales series for a product,
        ensuring zero-filling for days without sales.
        """
        now = datetime.utcnow().date()
        start_date = now - timedelta(days=days)

        # Query daily sums
        rows = (
            self.db.query(
                func.date(Sale.timestamp).label("sale_date"),
                func.coalesce(func.sum(SaleItem.quantity), 0).label("qty"),
            )
            .join(Sale, SaleItem.sale_id == Sale.id)
            .filter(
                SaleItem.product_id == product_id,
                func.date(Sale.timestamp) >= start_date.strftime("%Y-%m-%d"),
            )
            .group_by(func.date(Sale.timestamp))
            .all()
        )

        # Build full date range
        date_index = pd.date_range(start=start_date, end=now, freq="D")
        sales_dict = {str(r.sale_date): float(r.qty) for r in rows}

        df = pd.DataFrame(index=date_index)
        df["date_str"] = df.index.strftime("%Y-%m-%d")
        df["demand"] = df["date_str"].map(sales_dict).fillna(0.0)
        return df

    def _calc_errors(self, actual: np.ndarray, predicted: np.ndarray) -> Tuple[float, float, float]:
        """Calculates MAE, RMSE, and MAPE metrics on holdout test data."""
        if len(actual) == 0:
            return 0.0, 0.0, 0.0

        errors = actual - predicted
        mae = float(np.mean(np.abs(errors)))
        rmse = float(np.sqrt(np.mean(errors ** 2)))
        
        # Avoid division by zero in MAPE by replacing 0 with 1 for tiny baseline
        denom = np.where(actual == 0, 1.0, actual)
        mape = float(np.mean(np.abs(errors) / denom) * 100.0)

        return round(mae, 2), round(rmse, 2), round(mape, 2)

    def forecast_sma(self, series: np.ndarray, window: int = 7, forecast_horizon: int = 7) -> Tuple[List[float], Tuple[float, float, float]]:
        """Simple Moving Average (SMA)."""
        if len(series) < window + forecast_horizon:
            # Fallback
            val = float(np.mean(series)) if len(series) > 0 else 0.0
            return [round(val, 2)] * forecast_horizon, (0.0, 0.0, 0.0)

        train = series[:-forecast_horizon]
        test = series[-forecast_horizon:]

        # Backtest forecast on holdout
        pred_test = []
        history = list(train)
        for i in range(forecast_horizon):
            p = np.mean(history[-window:])
            pred_test.append(p)
            history.append(test[i])

        errors = self._calc_errors(test, np.array(pred_test))

        # Forward forecast next 7 days
        pred_future = []
        full_hist = list(series)
        for _ in range(forecast_horizon):
            nxt = float(np.mean(full_hist[-window:]))
            pred_future.append(round(max(0.0, nxt), 2))
            full_hist.append(nxt)

        return pred_future, errors

    def forecast_wma(self, series: np.ndarray, window: int = 7, forecast_horizon: int = 7) -> Tuple[List[float], Tuple[float, float, float]]:
        """Linearly Weighted Moving Average (WMA)."""
        if len(series) < window + forecast_horizon:
            val = float(np.mean(series)) if len(series) > 0 else 0.0
            return [round(val, 2)] * forecast_horizon, (0.0, 0.0, 0.0)

        weights = np.arange(1, window + 1)
        w_sum = weights.sum()

        train = series[:-forecast_horizon]
        test = series[-forecast_horizon:]

        pred_test = []
        history = list(train)
        for i in range(forecast_horizon):
            w_avg = np.sum(np.array(history[-window:]) * weights) / w_sum
            pred_test.append(w_avg)
            history.append(test[i])

        errors = self._calc_errors(test, np.array(pred_test))

        # Forward forecast
        pred_future = []
        full_hist = list(series)
        for _ in range(forecast_horizon):
            nxt = float(np.sum(np.array(full_hist[-window:]) * weights) / w_sum)
            pred_future.append(round(max(0.0, nxt), 2))
            full_hist.append(nxt)

        return pred_future, errors

    def forecast_exponential_smoothing(self, series: np.ndarray, alpha: float = 0.35, beta: float = 0.15, forecast_horizon: int = 7) -> Tuple[List[float], Tuple[float, float, float]]:
        """Holt's Linear Exponential Smoothing (Level + Trend)."""
        if len(series) < 14:
            val = float(np.mean(series)) if len(series) > 0 else 0.0
            return [round(val, 2)] * forecast_horizon, (0.0, 0.0, 0.0)

        train = series[:-forecast_horizon]
        test = series[-forecast_horizon:]

        # Fit on train
        level = train[0]
        trend = train[1] - train[0] if len(train) > 1 else 0.0

        for y in train[1:]:
            last_level = level
            level = alpha * y + (1 - alpha) * (level + trend)
            trend = beta * (level - last_level) + (1 - beta) * trend

        # Test holdout predictions
        pred_test = [max(0.0, level + h * trend) for h in range(1, forecast_horizon + 1)]
        errors = self._calc_errors(test, np.array(pred_test))

        # Re-fit on full series for forward forecast
        level = series[0]
        trend = series[1] - series[0] if len(series) > 1 else 0.0
        for y in series[1:]:
            last_level = level
            level = alpha * y + (1 - alpha) * (level + trend)
            trend = beta * (level - last_level) + (1 - beta) * trend

        pred_future = [round(max(0.0, level + h * trend), 2) for h in range(1, forecast_horizon + 1)]
        return pred_future, errors

    def forecast_ml_regression(self, df: pd.DataFrame, forecast_horizon: int = 7) -> Tuple[List[float], Tuple[float, float, float]]:
        """
        Supervised Machine Learning regression (Ridge with calendar & lag features).
        Features: lag_1, lag_2, lag_7 (weekly seasonality), rolling_mean_7, day_of_week.
        """
        data = df.copy()
        data["lag_1"] = data["demand"].shift(1)
        data["lag_2"] = data["demand"].shift(2)
        data["lag_7"] = data["demand"].shift(7)
        data["roll_7"] = data["demand"].shift(1).rolling(7).mean()
        data["dow"] = data.index.dayofweek
        data["is_weekend"] = data["dow"].isin([5, 6]).astype(int)

        data = data.dropna()
        if len(data) < forecast_horizon + 14:
            # Fallback
            val = float(data["demand"].mean()) if len(data) > 0 else 0.0
            return [round(val, 2)] * forecast_horizon, (0.0, 0.0, 0.0)

        feature_cols = ["lag_1", "lag_2", "lag_7", "roll_7", "dow", "is_weekend"]

        train_df = data.iloc[:-forecast_horizon]
        test_df = data.iloc[-forecast_horizon:]

        model = Ridge(alpha=1.0)
        model.fit(train_df[feature_cols], train_df["demand"])

        pred_test = model.predict(test_df[feature_cols])
        pred_test = np.clip(pred_test, 0, None)
        errors = self._calc_errors(test_df["demand"].values, pred_test)

        # Refit on all data to forecast forward
        full_model = Ridge(alpha=1.0)
        full_model.fit(data[feature_cols], data["demand"])

        # Multi-step rolling forward prediction
        future_preds = []
        recent_demands = list(data["demand"].values)

        last_date = df.index[-1]
        for step in range(1, forecast_horizon + 1):
            next_date = last_date + timedelta(days=step)
            dow = next_date.dayofweek
            is_wknd = 1 if dow in (5, 6) else 0

            feat = {
                "lag_1": recent_demands[-1],
                "lag_2": recent_demands[-2],
                "lag_7": recent_demands[-7] if len(recent_demands) >= 7 else recent_demands[-1],
                "roll_7": np.mean(recent_demands[-7:]),
                "dow": dow,
                "is_weekend": is_wknd,
            }
            X_next = pd.DataFrame([feat])[feature_cols]
            pred = float(full_model.predict(X_next)[0])
            pred = max(0.0, pred)
            future_preds.append(round(pred, 2))
            recent_demands.append(pred)

        return future_preds, errors

    def analyze_product_demand(self, product_id: int, history_days: int = 90) -> DemandAnalysisOut:
        """
        Executes the full Demand Analysis Tournament for an SKU:
        Compares Baseline Statistical models vs. Machine Learning model,
        evaluates MAE/RMSE/MAPE error metrics, and selects the optimal forecast.
        """
        product = self.db.query(Product).filter(Product.id == product_id).first()
        if not product:
            raise ValueError(f"Product {product_id} not found.")

        df = self.get_daily_demand_series(product_id, days=history_days)
        series = df["demand"].values

        # If zero demand throughout
        if series.sum() == 0:
            history_points = [DemandDataPoint(date=r["date_str"], actual_quantity=0.0) for _, r in df.iterrows()]
            zero_result = ModelForecastResult(
                model_name="Zero-Demand Baseline",
                model_type="BASELINE_STATISTICAL",
                predicted_next_day=0.0,
                forecast_7d_total=0.0,
                forecast_curve=[0.0] * 7,
                mae=0.0,
                rmse=0.0,
                mape=0.0,
                is_best_model=True,
            )
            return DemandAnalysisOut(
                product_id=product.id,
                product_name=product.name,
                sku=product.sku,
                history_days_analyzed=len(df),
                daily_history=history_points[-30:],
                models=[zero_result],
                recommended_model="Zero-Demand Baseline",
                recommended_daily_demand=0.0,
                demand_trend="STABLE",
                volatility_std=0.0,
            )

        # 1. SMA-7
        sma_curve, sma_err = self.forecast_sma(series, window=7)
        # 2. WMA-7
        wma_curve, wma_err = self.forecast_wma(series, window=7)
        # 3. Holt's Exponential Smoothing
        ses_curve, ses_err = self.forecast_exponential_smoothing(series)
        # 4. Machine Learning Ridge
        ml_curve, ml_err = self.forecast_ml_regression(df)

        models_list = [
            ModelForecastResult(
                model_name="Simple Moving Average (SMA-7)",
                model_type="BASELINE_STATISTICAL",
                predicted_next_day=sma_curve[0],
                forecast_7d_total=round(sum(sma_curve), 2),
                forecast_curve=sma_curve,
                mae=sma_err[0],
                rmse=sma_err[1],
                mape=sma_err[2],
            ),
            ModelForecastResult(
                model_name="Weighted Moving Avg (WMA-7)",
                model_type="BASELINE_STATISTICAL",
                predicted_next_day=wma_curve[0],
                forecast_7d_total=round(sum(wma_curve), 2),
                forecast_curve=wma_curve,
                mae=wma_err[0],
                rmse=wma_err[1],
                mape=wma_err[2],
            ),
            ModelForecastResult(
                model_name="Holt's Exponential Smoothing",
                model_type="BASELINE_STATISTICAL",
                predicted_next_day=ses_curve[0],
                forecast_7d_total=round(sum(ses_curve), 2),
                forecast_curve=ses_curve,
                mae=ses_err[0],
                rmse=ses_err[1],
                mape=ses_err[2],
            ),
            ModelForecastResult(
                model_name="Lag & Seasonality ML Regressor",
                model_type="MACHINE_LEARNING",
                predicted_next_day=ml_curve[0],
                forecast_7d_total=round(sum(ml_curve), 2),
                forecast_curve=ml_curve,
                mae=ml_err[0],
                rmse=ml_err[1],
                mape=ml_err[2],
            ),
        ]

        # Select tournament champion based on lowest MAE on holdout test data
        best_model = min(models_list, key=lambda m: (m.mae, m.mape))
        for m in models_list:
            if m.model_name == best_model.model_name:
                m.is_best_model = True

        # Calculate trend & volatility
        std_dev = round(float(np.std(series[-30:])), 2)
        recent_avg = np.mean(series[-14:])
        prior_avg = np.mean(series[-28:-14]) if len(series) >= 28 else recent_avg

        if recent_avg > prior_avg * 1.08:
            trend = "UPWARD"
        elif recent_avg < prior_avg * 0.92:
            trend = "DOWNWARD"
        else:
            trend = "STABLE"

        history_points = [
            DemandDataPoint(date=r["date_str"], actual_quantity=float(r["demand"]))
            for _, r in df.iterrows()
        ]

        return DemandAnalysisOut(
            product_id=product.id,
            product_name=product.name,
            sku=product.sku,
            history_days_analyzed=len(df),
            daily_history=history_points[-30:],  # Return past 30 days for clean chart display
            models=models_list,
            recommended_model=best_model.model_name,
            recommended_daily_demand=round(best_model.predicted_next_day, 1),
            demand_trend=trend,
            volatility_std=std_dev,
        )
