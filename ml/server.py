"""
KAAPPAAN — FastAPI ML Server
==============================
Endpoints:
  POST /predict          — XGBoost + MAPIE inference for a corridor
  POST /simulate         — SimPy 30-day supply simulation
  POST /route/recommend  — OSRM alternate route recommendation

Run:  uvicorn server:app --reload --port 8000
"""

import os, math, random, time, logging
from datetime import datetime, timezone
from typing import Optional

import numpy as np
import joblib
import simpy
import requests
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ── Optional Firestore ────────────────────────────────────────────────────────
try:
    import firebase_admin
    from firebase_admin import credentials, firestore as fs_admin
    if not firebase_admin._apps:
        firebase_admin.initialize_app()
    db = fs_admin.client()
    FIRESTORE_OK = True
except Exception as e:
    logging.warning(f"[Firestore] Not connected: {e}")
    db = None
    FIRESTORE_OK = False

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(title="KAAPPAAN ML Server", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
logging.basicConfig(level=logging.INFO)
log = logging.getLogger("kaappaan")

# ── Load Model Bundle ─────────────────────────────────────────────────────────
MODEL_PATH = os.path.join(os.path.dirname(__file__), "xgb_kaappaan.pkl")
BUNDLE = None

def load_bundle():
    global BUNDLE
    if os.path.exists(MODEL_PATH):
        BUNDLE = joblib.load(MODEL_PATH)
        log.info(f"[Model] Loaded from {MODEL_PATH} | F1: {BUNDLE.get('f1_scores')}")
    else:
        log.warning("[Model] xgb_kaappaan.pkl not found — run train_model.py first")

load_bundle()

# ── Corridor Config ───────────────────────────────────────────────────────────
CORRIDORS = {
    "C-01": {"name": "Zoji La",      "altitude": 3528},
    "C-02": {"name": "Baralacha La", "altitude": 4890},
    "C-03": {"name": "Khardung La",  "altitude": 5359},
    "C-04": {"name": "DSDBO Road",   "altitude": 5000},
    "C-05": {"name": "Sela Pass",    "altitude": 4170},
}

FEATURE_COLS = [
    "snowfall_cm", "windspeed_max_kmph", "temp_min_celsius", "precipitation_mm",
    "altitude_penalty", "day_of_year_sin", "day_of_year_cos",
    "season_flag", "historical_closure_freq",
]

def get_season_flag(month: int) -> int:
    if month in [3, 4, 5]: return 0
    if month in [6, 7, 8, 9]: return 1
    return 2

def build_features(corridor_id: str, snowfall_cm: float, windspeed_kmph: float,
                   temp_min_celsius: float, precipitation_mm: float) -> np.ndarray:
    altitude = CORRIDORS[corridor_id]["altitude"]
    now      = datetime.now()
    doy      = now.timetuple().tm_yday
    closure_freq = BUNDLE["historical_closure_freq"].get(corridor_id, {}).get(now.month, 0.0) if BUNDLE else 0.0

    return np.array([[
        snowfall_cm,
        windspeed_kmph,
        temp_min_celsius,
        precipitation_mm,
        altitude / 1000.0,
        math.sin(2 * math.pi * doy / 365),
        math.cos(2 * math.pi * doy / 365),
        get_season_flag(now.month),
        closure_freq,
    ]])

# ── Pydantic Schemas ──────────────────────────────────────────────────────────
class PredictRequest(BaseModel):
    corridor_id: str
    snowfall_cm: float = 0.0
    windspeed_kmph: float = 0.0
    temp_min_celsius: float = 5.0
    precipitation_mm: float = 0.0

class SimulateRequest(BaseModel):
    corridor_risks: dict  # {"C-01": "HIGH", "C-02": "LOW", ...}

class RouteRequest(BaseModel):
    corridor_id: str

# ── /predict ──────────────────────────────────────────────────────────────────
@app.post("/predict")
async def predict(req: PredictRequest):
    if not BUNDLE:
        raise HTTPException(503, "Model not loaded. Run train_model.py first.")
    if req.corridor_id not in CORRIDORS:
        raise HTTPException(400, f"Unknown corridor: {req.corridor_id}")

    xgb         = BUNDLE["models"][req.corridor_id]
    uncertainty = BUNDLE.get("uncertainties", {}).get(req.corridor_id, 0.08)
    X           = build_features(req.corridor_id, req.snowfall_cm, req.windspeed_kmph,
                                 req.temp_min_celsius, req.precipitation_mm)

    # Probability from XGBoost
    prob  = float(xgb.predict_proba(X)[0, 1])
    label = "HIGH" if prob > 0.65 else "MEDIUM" if prob > 0.40 else "LOW"

    doc = {
        "corridorId": req.corridor_id,
        "name": CORRIDORS[req.corridor_id]["name"],
        "probability": round(prob, 4),
        "uncertainty_lower": round(max(0, prob - uncertainty), 4),
        "uncertainty_upper": round(min(1, prob + uncertainty), 4),
        "risk_label": label,
        "prediction_horizon_hours": 24,
        "weather_snapshot": {
            "snowfall_cm": req.snowfall_cm,
            "windspeed_kmph": req.windspeed_kmph,
            "temp_min_celsius": req.temp_min_celsius,
            "precipitation_mm": req.precipitation_mm,
        },
        "predicted_at": datetime.now(timezone.utc).isoformat(),
        "model_version": "xgb_v1",
    }

    # Write to Firestore
    if FIRESTORE_OK and db:
        try:
            db.collection("corridor_predictions").document(req.corridor_id).set(doc)
        except Exception as e:
            log.warning(f"[Firestore] Write failed: {e}")

    return doc

# ── /simulate ─────────────────────────────────────────────────────────────────
POST_DATA = [
    {"id": "P-01", "name": "Daulat Beg Oldi", "corridor": "C-04", "fol_days": 12, "rations_days": 15},
    {"id": "P-02", "name": "Siachen Base",     "corridor": "C-02", "fol_days": 8,  "rations_days": 10},
    {"id": "P-03", "name": "Finger 4 Post",    "corridor": "C-01", "fol_days": 5,  "rations_days": 7},
    {"id": "P-04", "name": "Tawang FWD",       "corridor": "C-05", "fol_days": 14, "rations_days": 18},
    {"id": "P-05", "name": "Bumla ALP",        "corridor": "C-05", "fol_days": 3,  "rations_days": 5},
]

def _simulate_post(post: dict, risk: str, sim_days: int) -> tuple:
    """Single SimPy run for one forward post. Returns (fol_critical_day, rations_critical_day)."""
    env = simpy.Environment()
    state = {"fol": post["fol_days"], "rations": post["rations_days"],
             "fol_crit": sim_days + 1, "rations_crit": sim_days + 1}

    def consume():
        for day in range(sim_days):
            state["fol"]     = max(0, state["fol"]     - max(0, 1 + random.gauss(0, 0.2)))
            state["rations"] = max(0, state["rations"] - max(0, 1 + random.gauss(0, 0.2)))
            if state["fol"] < 3     and state["fol_crit"]     > sim_days: state["fol_crit"]     = day + 1
            if state["rations"] < 3 and state["rations_crit"] > sim_days: state["rations_crit"] = day + 1
            yield env.timeout(1)

    def resupply():
        interval = {"HIGH": sim_days + 1, "MEDIUM": 9, "LOW": 7}.get(risk, 7)
        delay = 0
        while delay < sim_days:
            yield env.timeout(interval)
            delay += interval
            if risk != "HIGH":
                state["fol"]     += post["fol_days"]
                state["rations"] += post["rations_days"]

    env.process(consume())
    env.process(resupply())
    env.run(until=sim_days)
    return state["fol_crit"], state["rations_crit"]

@app.post("/simulate")
async def simulate(req: SimulateRequest):
    SIM_DAYS, N_RUNS = 30, 10
    results = []

    for post in POST_DATA:
        risk     = req.corridor_risks.get(post["corridor"], "LOW")
        fol_runs = []
        rat_runs = []
        for _ in range(N_RUNS):
            f, r = _simulate_post(post, risk, SIM_DAYS)
            fol_runs.append(f); rat_runs.append(r)

        fol_crit = round(float(np.mean(fol_runs)), 1)
        rat_crit = round(float(np.mean(rat_runs)), 1)
        earliest = min(fol_crit, rat_crit)
        status   = "CRITICAL" if earliest <= 3 else "WARNING" if earliest <= 7 else "OK"

        results.append({
            "post_id": post["id"], "name": post["name"],
            "fol_critical_day": fol_crit, "rations_critical_day": rat_crit,
            "status": status,
        })

    results.sort(key=lambda x: min(x["fol_critical_day"], x["rations_critical_day"]))
    for i, r in enumerate(results): r["priority_rank"] = i + 1

    output = {"simulation_days": SIM_DAYS, "posts": results,
              "generated_at": datetime.now(timezone.utc).isoformat()}

    if FIRESTORE_OK and db:
        try:
            db.collection("simulation_results").document("latest").set(output)
        except Exception as e:
            log.warning(f"[Firestore] Sim write failed: {e}")

    return output

# ── /route/recommend ──────────────────────────────────────────────────────────
ALTERNATIVES = {
    "C-01": {"mode": "ROAD", "name": "Via Baralacha La", "extra_km": 180,
             "coords": [(74.8333, 34.34), (75.4667, 34.27), (77.2667, 32.73), (77.5771, 34.15)]},
    "C-02": {"mode": "AIR",  "name": "Helicopter from Manali", "extra_km": 0, "coords": []},
    "C-03": {"mode": "ROAD", "name": "Via Tanglang La", "extra_km": 60,
             "coords": [(77.5771, 34.15), (77.72, 33.71), (77.6030, 34.28)]},
    "C-04": {"mode": "AIR",  "name": "DBO Airstrip (IAF AN-32)", "extra_km": 0, "coords": []},
    "C-05": {"mode": "ROAD", "name": "Via Bomdila", "extra_km": 90,
             "coords": [(91.8583, 27.59), (92.5820, 27.26), (92.7927, 26.63)]},
}

@app.post("/route/recommend")
async def route_recommend(req: RouteRequest):
    if req.corridor_id not in ALTERNATIVES:
        raise HTTPException(400, f"Unknown corridor: {req.corridor_id}")

    alt      = ALTERNATIVES[req.corridor_id]
    geometry = {"type": "LineString", "coordinates": alt["coords"]}
    distance = None
    duration = None

    # Try OSRM for ROAD alternatives
    if alt["mode"] == "ROAD" and len(alt["coords"]) >= 2:
        try:
            start = alt["coords"][0]
            end   = alt["coords"][-1]
            osrm  = (f"http://router.project-osrm.org/route/v1/driving/"
                     f"{start[0]},{start[1]};{end[0]},{end[1]}"
                     f"?overview=full&geometries=geojson")
            r = requests.get(osrm, timeout=8)
            if r.ok:
                route    = r.json()["routes"][0]
                distance = round(route["distance"] / 1000, 1)
                duration = round(route["duration"] / 3600, 1)
                geometry = route["geometry"]
        except Exception as e:
            log.warning(f"[OSRM] Failed: {e} — using fallback")

    distance = distance or (CORRIDORS.get(req.corridor_id, {}).get("altitude", 300))
    duration = duration or (round((distance or 400) / 30, 1))

    rec = (f"Reroute via {alt['name']}. "
           + (f"ETA +{round(alt['extra_km']/30, 1)}h vs normal route." if alt["extra_km"] else "AIR mode — coordinate with IAF."))

    return {
        "blocked_corridor": req.corridor_id,
        "alternative_mode": alt["mode"],
        "alternative_name": alt["name"],
        "distance_km": distance,
        "duration_hours": duration,
        "geometry": geometry,
        "recommendation": rec,
    }

# ── Health ────────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": BUNDLE is not None,
        "firestore": FIRESTORE_OK,
        "corridors": list(CORRIDORS.keys()),
    }
