"""
KAAPPAAN — Rohtang / Baralacha La Retrospective Validation
============================================================
Validates that the trained XGBoost model predicts HIGH disruption risk
on Oct 12–13, 2023 — at least 18–24 hours before the documented
Oct 14–19, 2023 heavy snowfall closure of Baralacha La / Rohtang area.

Run:  python rohtang_validation.py
Requires: xgb_kaappaan.pkl (run train_model.py first)
"""

import math, joblib
import numpy as np
import pandas as pd
import requests
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from datetime import datetime

MODEL_PATH = "xgb_kaappaan.pkl"
CORRIDOR_ID = "C-02"     # Baralacha La
LAT, LON    = 32.7333, 77.2667
START, END  = "2023-10-01", "2023-10-25"

CLOSURE_START = "2023-10-14"
CLOSURE_END   = "2023-10-19"

def get_season_flag(month):
    if month in [3,4,5]: return 0
    if month in [6,7,8,9]: return 1
    return 2

def fetch_data():
    print("[1] Fetching Open-Meteo data for Baralacha La, Oct 2023…")
    url = "https://archive-api.open-meteo.com/v1/archive"
    params = {
        "latitude": LAT, "longitude": LON,
        "start_date": START, "end_date": END,
        "daily": "snowfall_sum,windspeed_10m_max,temperature_2m_min,precipitation_sum",
        "timezone": "Asia/Kolkata",
    }
    r = requests.get(url, params=params, timeout=30)
    r.raise_for_status()
    d = r.json()["daily"]
    df = pd.DataFrame({
        "date": pd.to_datetime(d["time"]),
        "snowfall_cm": [v or 0 for v in d["snowfall_sum"]],
        "windspeed_max_kmph": [v or 0 for v in d["windspeed_10m_max"]],
        "temp_min_celsius": [v or 0 for v in d["temperature_2m_min"]],
        "precipitation_mm": [v or 0 for v in d["precipitation_sum"]],
    })
    print(f"   Fetched {len(df)} days")
    return df

def build_features(row, closure_freq, altitude=4890):
    doy = row["date"].timetuple().tm_yday
    freq = closure_freq.get(row["date"].month, 0.0)
    return [
        row["snowfall_cm"], row["windspeed_max_kmph"],
        row["temp_min_celsius"], row["precipitation_mm"],
        altitude / 1000.0,
        math.sin(2 * math.pi * doy / 365),
        math.cos(2 * math.pi * doy / 365),
        get_season_flag(row["date"].month),
        freq,
    ]

def main():
    # Load model
    print("[0] Loading model bundle…")
    bundle = joblib.load(MODEL_PATH)
    mapie  = bundle["models"][CORRIDOR_ID]
    xgb    = mapie.estimator_
    closure_freq = bundle["historical_closure_freq"].get(CORRIDOR_ID, {})
    print(f"   Model loaded | F1(C-02)={bundle['f1_scores'].get(CORRIDOR_ID)}")

    # Fetch data
    df = fetch_data()

    # Build features and predict
    print("[2] Running inference on Oct 1–25, 2023…")
    probs = []
    for _, row in df.iterrows():
        X    = np.array([build_features(row, closure_freq)])
        prob = float(xgb.predict_proba(X)[0, 1])
        probs.append(prob)
    df["probability"] = probs
    df["risk_label"]  = df["probability"].apply(
        lambda p: "HIGH" if p > 0.65 else "MEDIUM" if p > 0.40 else "LOW"
    )

    # Find first HIGH prediction before closure
    pre_closure = df[df["date"] < pd.Timestamp(CLOSURE_START)]
    high_days   = pre_closure[pre_closure["risk_label"] == "HIGH"]

    print("\n[3] VALIDATION RESULT")
    print("=" * 50)
    if len(high_days) > 0:
        first_high = high_days.iloc[-1]  # last HIGH before closure = earliest warning
        closure_dt = pd.Timestamp(CLOSURE_START)
        lead_hours = (closure_dt - first_high["date"]).total_seconds() / 3600
        print(f"   ✅ Model predicted HIGH risk on {first_high['date'].strftime('%Y-%m-%d')}")
        print(f"      Probability: {first_high['probability']:.2%}")
        print(f"      Lead time:   {lead_hours:.0f} hours before Oct 14 closure")
        if lead_hours >= 18:
            print(f"   ✅ PASSES: ≥18h lead time requirement")
        else:
            print(f"   ⚠  Lead time {lead_hours:.0f}h < 18h threshold")
    else:
        print("   ⚠  No HIGH predictions found before closure window")

    print("\n   Daily Probabilities (Oct 10–19):")
    window = df[(df["date"] >= "2023-10-10") & (df["date"] <= "2023-10-19")]
    for _, row in window.iterrows():
        marker = " ← CLOSURE START" if row["date"].strftime("%Y-%m-%d") == CLOSURE_START else ""
        print(f"   {row['date'].strftime('%b %d')}: {row['probability']:.2%} [{row['risk_label']}]{marker}")

    # Plot
    print("\n[4] Saving plot → rohtang_validation.png")
    fig, ax = plt.subplots(figsize=(12, 5))
    ax.set_facecolor("#0f1a2e")
    fig.patch.set_facecolor("#070d1a")

    dates = df["date"]
    ax.plot(dates, df["probability"], color="#00d4aa", linewidth=2, label="P(disruption)")
    ax.fill_between(dates, df["probability"], alpha=0.15, color="#00d4aa")
    ax.axhline(0.65, color="#ef4444", linestyle="--", linewidth=1, label="HIGH threshold (0.65)")
    ax.axhline(0.40, color="#f59e0b", linestyle="--", linewidth=1, label="MEDIUM threshold (0.40)")

    # Closure window
    ax.axvspan(pd.Timestamp(CLOSURE_START), pd.Timestamp(CLOSURE_END),
               alpha=0.25, color="#ef4444", label="Actual closure (Oct 14–19)")

    ax.set_title("Baralacha La — Disruption Probability, October 2023\n"
                 "KAAPPAAN XGBoost Retrospective Validation",
                 color="#e2e8f0", fontsize=13)
    ax.set_xlabel("Date", color="#94a3b8")
    ax.set_ylabel("P(disruption)", color="#94a3b8")
    ax.tick_params(colors="#94a3b8")
    ax.set_ylim(0, 1)
    ax.legend(facecolor="#0f1a2e", labelcolor="#e2e8f0")
    for spine in ax.spines.values():
        spine.set_edgecolor("#1e3a5f")

    plt.tight_layout()
    plt.savefig("rohtang_validation.png", dpi=150, facecolor=fig.get_facecolor())
    print("   Saved rohtang_validation.png")
    print("=" * 50)

if __name__ == "__main__":
    main()
