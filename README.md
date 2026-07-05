# 🛡️ KAAPPAAN — AI Military Logistics Intelligence

> **காப்பான் (Protector)** — Predictive supply chain disruption management for high-altitude military operations in India.

## Stack
| Layer | Tech |
|-------|------|
| Frontend | React 18 + Vite + Tailwind CSS |
| Maps | Google Maps JavaScript API (`@react-google-maps/api`) |
| Backend | Firebase Cloud Functions (Node 18 + Express) |
| Database | Firestore (real-time) |
| Auth | Firebase Auth (Google Sign-In) |
| AI | Google Gemini 1.5 Flash |
| Weather | OpenWeatherMap API |
| Hosting | Firebase Hosting |

## Features
- 🗺 **Map View** — Live corridor risk overlays on Google Maps (dark military style)
- 🚨 **Real-time Alerts** — Firestore-powered live alert feed
- 🧠 **Prediction Engine** — Rule-based risk scoring (LOW / MEDIUM / HIGH)
- 📋 **AI SITREP** — Gemini-generated military situation reports
- 🎯 **Simulation** — Corridor disruption impact simulator
- 🔐 **Auth** — Firebase Google Sign-In

## Setup

### 1. Clone & install
```bash
cd frontend && npm install
cd ../functions && npm install
```

### 2. Fill in environment variables
- `frontend/.env` — Firebase config + Maps API key + Functions URL
- `functions/.env` — Gemini API key + OpenWeatherMap API key
- `.firebaserc` — Replace `YOUR_FIREBASE_PROJECT_ID` with your project ID

### 3. Enable Firebase services
In Firebase Console:
- Authentication → Enable **Google** provider
- Firestore Database → Create in **Native mode**
- Functions → Enable (requires Blaze plan)

### 4. Run locally
```bash
# Terminal 1 — Frontend
cd frontend && npm run dev

# Terminal 2 — Functions emulator
firebase emulators:start --only functions
```

### 5. Deploy
```bash
cd frontend && npm run build
firebase deploy
```

## Corridors Covered
| ID | Name | Region |
|----|------|--------|
| `leh-manali` | Leh–Manali Highway (NH-3) | Ladakh |
| `zoji-la` | Zoji La Pass (NH-1) | Ladakh / J&K |
| `khardung-la` | Khardung La | North Ladakh |
| `dbo-road` | DSDBO Road | North Ladakh |
| `tawang-road` | Tawang–Tezpur Road (NH-13) | Arunachal Pradesh |

## Architecture
```
Weather API (OpenWeatherMap)
       ↓
Firebase Function (/predict)
  → parseWeather + assessRisk (logic.js)
  → Save to Firestore (corridorStatus, alerts)
       ↓
React Dashboard (real-time via onSnapshot)
  → MapView | AlertPanel | SimulationPanel
       ↓
Firebase Function (/sitrep)
  → Gemini AI → SITREP report
```
