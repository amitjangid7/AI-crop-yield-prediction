# AgriYield AI

Full-stack precision agriculture web application built from the dissertation **"AI for Crop Yield Prediction using Weather and Soil Data"** by **Amit** (B.Tech CSE AI & ML, KCC Institute of Technology and Management, Gr. Noida, Roll No. `2404921530035`, submitted `11/08/2025`).

## Features

1. **Overview Dashboard** — Dissertation headline KPIs (Random Forest **75.6% explained variance**, sub-second inference, **+7.6% yield gain potential** worth **~$620/ha**), live feature-driver snapshot, crop cohort summary, and institutional attribution (NEMI, Drishti CPS, IIT Indore, Innovation Hub UP).
2. **Multi-Modal Yield Prediction Studio** — Adjust weather, soil, NPK, management, crop type, and agricultural region inputs. Runs both a **Linear Regression prototype** and a **Random Forest Regressor** returning predicted yield (`t/ha`), 95% confidence interval, economic impact (`$/ha`), and top drivers. Includes **Scenario A vs B** comparison and **Batch CSV upload/export** (up to 200 rows).
3. **Data Explorer & Correlation Analytics** — Interactive **13×13 Pearson correlation heatmap** with toggle between the **exact dissertation reference matrix (p.5)** and the **live 360-row sample dataset matrix**, feature importance bar chart, 80/20 train/test split evaluation scatter plot, and expandable dataset browser.
4. **Groq AI Agronomist Copilot & Explain Drawer** — Streaming server-side proxy to `https://api.groq.com/openai/v1/chat/completions` (`GROQ_API_KEY` stays strictly server-side). Supports model switching (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b`), free-tier TPM/RPD/RPM visibility, `429 Retry-After` cooldown handling, and a toggleable **Offline Advisor Mode** rule-based fallback.
5. **Docs & Research Tab** — Scope, technical/practical objectives, exact dissertation Python prototype code & 8-row dataset, limitations, rural implementation challenges, future directions (IoT sensors, satellite/remote sensing, mobile apps), and all 9 research references.

## Quick Start (Zero External Services Required)

AgriYield AI runs **100% out of the box** using its built-in TypeScript ML engine (OLS Linear Regression + seeded 48-tree Random Forest Regressor) trained on `data/agriyield_sample.csv`.

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for live Groq streaming)
cp .env.example .env.local
# Edit .env.local and add GROQ_API_KEY from https://console.groq.com/keys

# 3. Run development server
npm run dev
```

Open `http://localhost:3000`. Without `GROQ_API_KEY`, the AI Copilot automatically falls back to **Offline Advisor Mode**.

> **Windows PowerShell note:** If script execution policy blocks `npm`, use `npm.cmd install`, `npm.cmd run dev`, `npm.cmd test`, etc.

## Optional: Python FastAPI + scikit-learn ML Service

If you want predictions served directly from Python scikit-learn:

```bash
cd ml_service
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```

Then set `ML_SERVICE_URL=http://127.0.0.1:8000` in `.env.local`. Next.js `/api/predict` automatically proxies to FastAPI when reachable and seamlessly falls back to the built-in ML engine otherwise.

You can also run the exact 8-row dissertation prototype directly:

```bash
python ml_service/train_prototype.py
# Expected output: Predicted Crop Yield: 3.25 tons/hectare
```

## Scripts & Verification

```bash
npm test         # Run Vitest unit tests (ML engine, /api/predict, /api/analytics, /api/groq)
npm run typecheck # Run TypeScript strict type checking
npm run build    # Production Next.js build
```

## Repository Structure

```text
data/
  agriyield_sample.csv       # 360-row multi-modal sample dataset (all 13 dissertation vars + Crop_Type, Region)
  dissertation_prototype.csv # Exact 8-row prototype dataset (PDF p.8)
ml_service/
  main.py                    # Optional FastAPI + scikit-learn microservice
  train_prototype.py         # Exact Python prototype from PDF p.8-10
  requirements.txt
src/
  app/api/
    predict/route.ts         # Single & batch prediction API (FastAPI proxy + built-in fallback)
    analytics/route.ts       # Correlation matrices, feature importances, train/test split metrics
    groq/route.ts            # Streaming Groq Cloud proxy with 429 Retry-After & Offline fallback
  components/                # OverviewDashboard, PredictionStudio, DataAnalytics, GroqCopilot, ExplainDrawer, ProjectDocs
  lib/                       # mlEngine, dataset, constants, validation, groqClient, fallbackAdvisor, types
tests/
  predict.test.ts            # ML engine & prediction API unit tests
  groq.test.ts               # Groq proxy route tests (missing key, 429, streaming, validation)
```
