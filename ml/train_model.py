"""
KAAPPAAN — XGBoost Training Script
===================================
Fetches historical weather from Open-Meteo (2018–2023) for all 5 corridor passes,
engineers features, trains one XGBoost + MAPIE model per corridor,
and saves the bundle to xgb_kaappaan.pkl.

Run once:  python train_model.py
Output:    xgb_kaappaan.pkl  (loaded by server.py at startup)
"""

import time
import math
import joblib
import requests
import numpy as np
import pandas as pd
from datetime import datetime
from xgboost import XGBClassifier
from sklearn.model_selection import train_test_split, cross_val_predict, StratifiedKFold
from sklearn.metrics import f1_score, precision_score, recall_score

# ── Corridor Definitions ──────────────────────────────────────────────────────
CORRIDORS = {
    "C-01": {"name": "Zoji La",      "lat": 34.2667, "lon": 75.4667, "altitude": 3528},
    "C-02": {"name": "Baralacha La", "lat": 32.7333, "lon": 77.2667, "altitude": 4890},
    "C-03": {"name": "Khardung La",  "lat": 34.2790, "lon": 77.6030, "altitude": 5359},
    "C-04": {"name": "DSDBO Road",   "lat": 35.1500, "lon": 77.8500, "altitude": 5000},
    "C-05": {"name": "Sela Pass",    "lat": 27.5100, "lon": 92.0700, "altitude": 4170},
}

FEATURE_COLS = [
    "snowfall_cm", "windspeed_max_kmph", "temp_min_celsius", "precipitation_mm",
    "altitude_penalty", "day_of_year_sin", "day_of_year_cos",
    "season_flag", "historical_closure_freq",
]

# ── Label Rules ───────────────────────────────────────────────────────────────
def get_label(corridor_id: str, month: int, precipitation_mm: float) -> int:
    """Ground truth: 1 = disrupted, 0 = open, based on documented closure windows."""
    p = precipitation_mm or 0
    if corridor_id == "C-01":  # Zoji La: closes Nov–Apr
        return 1 if month in [11, 12, 1, 2, 3, 4] else 0
    if corridor_id == "C-02":  # Baralacha La: closes Oct–May
        return 1 if month in [10, 11, 12, 1, 2, 3, 4, 5] else 0
    if corridor_id == "C-03":  # Khardung La: heavy rain Jun–Sep >15mm
        return 1 if (month in [6, 7, 8, 9] and p > 15) else 0
    if corridor_id == "C-04":  # DSDBO Road: closes Nov–May
        return 1 if month in [11, 12, 1, 2, 3, 4, 5] else 0
    if corridor_id == "C-05":  # Sela Pass: closes Dec–Mar; Sep–Nov >20mm
        if month in [12, 1, 2, 3]: return 1
        if month in [9, 10, 11] and p > 20: return 1
        return 0
    return 0

def get_season_flag(month: int) -> int:
    if month in [3, 4, 5]: return 0   # summer
    if month in [6, 7, 8, 9]: return 1 # monsoon
    return 2                            # winter

# ── Open-Meteo Fetch ──────────────────────────────────────────────────────────
def fetch_open_meteo(lat: float, lon: float, start: str = "2018-01-01", end: str = "2023-12-31") -> pd.DataFrame:
    url = "https://archive-api.open-meteo.com/v1/archive"
    params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": start,
        "end_date": end,
        "daily": "snowfall_sum,windspeed_10m_max,temperature_2m_min,precipitation_sum,weathercode",
        "timezone": "Asia/Kolkata",
    }
    for attempt in range(3):
        try:
            r = requests.get(url, params=params, timeout=30)
            r.raise_for_status()
            data = r.json()["daily"]
            df = pd.DataFrame(data)
            df.rename(columns={
                "time": "date",
                "snowfall_sum": "snowfall_cm",
                "windspeed_10m_max": "windspeed_max_kmph",
                "temperature_2m_min": "temp_min_celsius",
                "precipitation_sum": "precipitation_mm",
                "weathercode": "weathercode",
            }, inplace=True)
            df["date"] = pd.to_datetime(df["date"])
            # Fix NaN without inplace (pandas 2.x Copy-on-Write)
            df["snowfall_cm"]        = df["snowfall_cm"].fillna(0)
            df["precipitation_mm"]   = df["precipitation_mm"].fillna(0)
            df["windspeed_max_kmph"] = df["windspeed_max_kmph"].fillna(df["windspeed_max_kmph"].median())
            df["temp_min_celsius"]   = df["temp_min_celsius"].fillna(df["temp_min_celsius"].median())
            return df
        except Exception as e:
            print(f"  Attempt {attempt+1} failed: {e}")
            time.sleep(3)
    raise RuntimeError(f"Failed to fetch Open-Meteo for ({lat}, {lon})")

# ── Feature Engineering ───────────────────────────────────────────────────────
def engineer_features(df: pd.DataFrame, corridor_id: str, altitude: float,
                       closure_freq: dict) -> pd.DataFrame:
    df = df.copy()
    doy = df["date"].dt.day_of_year
    df["altitude_penalty"]       = altitude / 1000.0
    df["day_of_year_sin"]        = np.sin(2 * math.pi * doy / 365)
    df["day_of_year_cos"]        = np.cos(2 * math.pi * doy / 365)
    df["season_flag"]            = df["date"].dt.month.apply(get_season_flag)
    df["historical_closure_freq"]= df["date"].dt.month.map(closure_freq).fillna(0)
    return df

def compute_closure_freq(df: pd.DataFrame, corridor_id: str) -> dict:
    """Compute fraction of days per month that are historically closed."""
    df = df.copy()
    df["label"] = df.apply(
        lambda r: get_label(corridor_id, r["date"].month, r["precipitation_mm"]), axis=1
    )
    freq = df.groupby(df["date"].dt.month)["label"].mean().to_dict()
    return freq

# ── Main Training Loop ────────────────────────────────────────────────────────
def main():
    print("=" * 60)
    print("KAAPPAAN — XGBoost Training")
    print("=" * 60)

    bundle = {
        "models": {},
        "historical_closure_freq": {},
        "uncertainties": {},
        "feature_cols": FEATURE_COLS,
        "f1_scores": {},
        "trained_at": datetime.utcnow().isoformat(),
    }

    for cid, meta in CORRIDORS.items():
        print(f"\n[{cid}] {meta['name']} — fetching Open-Meteo data…")
        df = fetch_open_meteo(meta["lat"], meta["lon"])
        time.sleep(1)  # rate-limit courtesy

        # Compute ground truth labels
        df["label"] = df.apply(
            lambda r: get_label(cid, r["date"].month, r["precipitation_mm"]), axis=1
        )
        print(f"  Rows: {len(df)}, Disruption days: {df['label'].sum()} "
              f"({df['label'].mean()*100:.1f}%)")

        # Compute historical closure frequency per month
        closure_freq = compute_closure_freq(df, cid)
        bundle["historical_closure_freq"][cid] = closure_freq

        # Feature engineering
        df = engineer_features(df, cid, meta["altitude"], closure_freq)

        X = df[FEATURE_COLS].values
        y = df["label"].values

        # Train / test split — stratified
        X_tr, X_te, y_tr, y_te = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )

        # XGBoost base classifier
        # scale_pos_weight: only boost minority positives; if class 1 is already
        # majority, use 1.0 (no adjustment — otherwise int(0.x) = 0 kills predictions)
        neg_count = int((y_tr == 0).sum())
        pos_count = int((y_tr == 1).sum())
        if pos_count > 0 and neg_count > pos_count:
            scale_pos = max(1, neg_count // pos_count)
        else:
            scale_pos = 1  # class 1 is majority or balanced — no adjustment
        xgb = XGBClassifier(
            n_estimators=200,
            max_depth=5,
            learning_rate=0.05,
            scale_pos_weight=scale_pos,
            eval_metric="logloss",
            random_state=42,
        )

        # Compute cross-validated probabilities for uncertainty estimation
        print(f"  Training XGBoost + computing CV uncertainty…")
        cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
        cv_probs = cross_val_predict(xgb, X_tr, y_tr, cv=cv, method='predict_proba')[:, 1]
        uncertainty = float(np.std(cv_probs))  # per-corridor uncertainty band

        # Fit final model on full training set
        xgb.fit(X_tr, y_tr)

        # Evaluate on test set
        y_pred = xgb.predict(X_te)
        f1  = f1_score(y_te, y_pred, zero_division=0)
        pre = precision_score(y_te, y_pred, zero_division=0)
        rec = recall_score(y_te, y_pred, zero_division=0)
        print(f"  F1={f1:.3f}  Precision={pre:.3f}  Recall={rec:.3f}  Uncertainty=±{uncertainty:.3f}")

        bundle["models"][cid]        = xgb
        bundle["uncertainties"][cid] = round(uncertainty, 4)
        bundle["f1_scores"][cid]     = round(f1, 4)

    # Save bundle
    out_path = "xgb_kaappaan.pkl"
    joblib.dump(bundle, out_path)
    print(f"\nModel saved → {out_path}")
    print(f"   F1 scores: {bundle['f1_scores']}")
    print("=" * 60)

if __name__ == "__main__":
    main()
