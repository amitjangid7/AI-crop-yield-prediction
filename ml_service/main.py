"""
AgriYield AI — Optional Python FastAPI + scikit-learn ML Service
Trains both the baseline Linear Regression prototype and a Random Forest Regressor
on `data/agriyield_sample.csv` and exposes `/health`, `/predict`, and `/analytics`.
"""

from __future__ import annotations

import os
import time
from pathlib import Path
from typing import Literal

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT_DIR / "data" / "agriyield_sample.csv"

NUMERIC_FEATURES = [
    "Temp",
    "Rainfall",
    "Humidity",
    "Sunshine_Hrs",
    "Soil_pH",
    "Organic_Mat",
    "Nitrogen",
    "Phosphorus",
    "Potassium",
    "Soil_Moist",
    "Fertilizer",
    "Pesticide",
]

CROP_PRICE_USD_PER_TON = {
    "Wheat": 285.0,
    "Rice": 360.0,
    "Maize": 230.0,
    "Soybean": 480.0,
    "Cotton": 690.0,
    "Sugarcane": 140.0,
}

CROP_BASE_MULTIPLIER = {
    "Wheat": 1.0,
    "Rice": 1.12,
    "Maize": 1.24,
    "Soybean": 0.78,
    "Cotton": 0.65,
    "Sugarcane": 1.85,
}

app = FastAPI(
    title="AgriYield AI ML Service",
    description="scikit-learn Linear Regression & Random Forest yield prediction API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictionInput(BaseModel):
    temperature: float = Field(..., ge=0, le=55)
    rainfall: float = Field(..., ge=0, le=600)
    humidity: float = Field(..., ge=5, le=100)
    sunshineHours: float = Field(..., ge=0, le=16)
    soilPh: float = Field(..., ge=3.5, le=9.5)
    organicMatter: float = Field(..., ge=0.1, le=12)
    soilMoisture: float = Field(..., ge=5, le=95)
    nitrogen: float = Field(..., ge=0, le=250)
    phosphorus: float = Field(..., ge=0, le=150)
    potassium: float = Field(..., ge=0, le=250)
    fertilizer: float = Field(..., ge=0, le=350)
    pesticide: float = Field(..., ge=0, le=80)
    cropType: Literal["Wheat", "Rice", "Maize", "Soybean", "Cotton", "Sugarcane"] = "Wheat"
    region: str = "Indo-Gangetic Plain (UP)"


class ModelStore:
    def __init__(self) -> None:
        if not DATA_PATH.exists():
            raise RuntimeError(f"Dataset not found at {DATA_PATH}")
        self.df = pd.read_csv(DATA_PATH)
        self.X = self.df[NUMERIC_FEATURES].copy()
        self.y = self.df["Crop_Yield"].copy()

        X_train, X_test, y_train, y_test = train_test_split(
            self.X, self.y, test_size=0.2, random_state=42
        )
        self.X_test = X_test
        self.y_test = y_test

        self.lr = LinearRegression()
        self.lr.fit(X_train, y_train)

        self.rf = RandomForestRegressor(
            n_estimators=160,
            max_depth=12,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
        )
        self.rf.fit(X_train, y_train)

        lr_pred = self.lr.predict(X_test)
        rf_pred = self.rf.predict(X_test)

        self.lr_metrics = _compute_metrics(y_test, lr_pred)
        self.rf_metrics = _compute_metrics(y_test, rf_pred)
        self.feature_importances = [
            {"feature": col, "importance": round(float(imp), 4)}
            for col, imp in sorted(
                zip(NUMERIC_FEATURES, self.rf.feature_importances_),
                key=lambda pair: pair[1],
                reverse=True,
            )
        ]


def _compute_metrics(y_true: pd.Series, y_pred: np.ndarray) -> dict[str, float]:
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    mae = float(mean_absolute_error(y_true, y_pred))
    r2 = float(r2_score(y_true, y_pred))
    return {
        "r2": round(r2, 4),
        "explainedVariance": round(r2 * 100, 1),
        "mae": round(mae, 3),
        "rmse": round(rmse, 3),
    }


store = ModelStore()


@app.get("/health")
def health() -> dict[str, object]:
    return {
        "status": "ok",
        "engine": "python-fastapi-sklearn",
        "rows": len(store.df),
        "rfExplainedVariance": store.rf_metrics["explainedVariance"],
    }


@app.post("/predict")
def predict(payload: PredictionInput) -> dict[str, object]:
    try:
        start = time.perf_counter()
        row = pd.DataFrame(
            [
                {
                    "Temp": payload.temperature,
                    "Rainfall": payload.rainfall,
                    "Humidity": payload.humidity,
                    "Sunshine_Hrs": payload.sunshineHours,
                    "Soil_pH": payload.soilPh,
                    "Organic_Mat": payload.organicMatter,
                    "Nitrogen": payload.nitrogen,
                    "Phosphorus": payload.phosphorus,
                    "Potassium": payload.potassium,
                    "Soil_Moist": payload.soilMoisture,
                    "Fertilizer": payload.fertilizer,
                    "Pesticide": payload.pesticide,
                }
            ]
        )

        crop_mult = CROP_BASE_MULTIPLIER.get(payload.cropType, 1.0)
        price_per_ton = CROP_PRICE_USD_PER_TON.get(payload.cropType, 285.0)

        lr_raw = float(store.lr.predict(row)[0])
        rf_tree_preds = np.array([tree.predict(row.to_numpy())[0] for tree in store.rf.estimators_])
        rf_raw = float(rf_tree_preds.mean())
        rf_std = float(rf_tree_preds.std())

        rf_yield = max(0.4, rf_raw * crop_mult)
        lr_yield = max(0.4, lr_raw * crop_mult)
        ci_half = max(0.14, 1.96 * rf_std * crop_mult * 0.45)

        baseline_mean = float(store.y.mean()) * crop_mult
        delta_pct = ((rf_yield - baseline_mean) / baseline_mean) * 100.0
        optimized_gain_usd = (rf_yield * 0.076) * price_per_ton

        latency_ms = round((time.perf_counter() - start) * 1000, 2)

        return {
            "engine": "python-fastapi-sklearn",
            "latencyMs": latency_ms,
            "cropType": payload.cropType,
            "region": payload.region,
            "linearRegression": {
                "predictedYield": round(lr_yield, 2),
                "confidenceLow": round(max(0.2, lr_yield - ci_half * 1.25), 2),
                "confidenceHigh": round(lr_yield + ci_half * 1.25, 2),
            },
            "randomForest": {
                "predictedYield": round(rf_yield, 2),
                "confidenceLow": round(max(0.2, rf_yield - ci_half), 2),
                "confidenceHigh": round(rf_yield + ci_half, 2),
            },
            "economicImpact": {
                "grossRevenuePerHa": round(rf_yield * price_per_ton, 0),
                "deltaVsRegionalAvgPct": round(delta_pct, 1),
                "deltaVsRegionalAvgUsd": round((rf_yield - baseline_mean) * price_per_ton, 0),
                "aiOptimizationPotentialUsd": round(optimized_gain_usd, 0),
                "pricePerTonUsd": price_per_ton,
            },
            "topDrivers": store.feature_importances[:5],
            "metrics": {
                "linearRegression": store.lr_metrics,
                "randomForest": store.rf_metrics,
            },
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
