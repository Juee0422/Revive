# REVIVE — AI Photo Digitization & Restoration Studio

> **"Your memories, beautifully preserved."**  
> *From paper memories to timeless digital photographs.*

REVIVE is an identity-preserving printed photograph digitization and restoration studio built with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **Python + FastAPI + OpenCV + Pillow + NumPy + SciPy** on the backend.

## Core Preservation Principles

REVIVE is **not** an AI image generator or face beautification engine. Every operation prioritizes faithful archival preservation:

- **Original facial identity, expressions, proportions, and skin texture** remain untouched (with automatic face-region protection masks).
- **Original colours and colour temperature** are preserved in CIELAB space; black-and-white photographs are never automatically colorized.
- **Natural photographic film grain and soft focus** are respected rather than aggressively smoothed or oversharpened.
- **Boundary detection & perspective rectification** isolate the printed photograph from desks, fingers, and album pages while retaining natural aspect ratios.
- **Conservative glare attenuation** reduces recoverable glossy reflections and honestly reports clipped white areas instead of fabricating missing pixels.
- **Every operation is reversible** on derived copies while maintaining an untouched immutable original source.

## Project Structure

```text
Revive/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── models/schemas.py
│   │   ├── routes/{scan.py, photo.py, memories.py}
│   │   └── services/
│   │       ├── image_validation.py
│   │       ├── photo_detection.py
│   │       ├── perspective.py
│   │       ├── face_preservation.py
│   │       ├── glare_reduction.py
│   │       ├── image_analysis.py
│   │       ├── image_enhancement.py
│   │       ├── quality_audit.py
│   │       └── storage.py
│   ├── tests/test_pipeline.py
│   └── requirements.txt
├── frontend/
│   ├── public/samples/
│   ├── src/
│   │   ├── components/
│   │   ├── context/StudioContext.tsx
│   │   ├── pages/{Home,Digitize,Scanner,Editor,Export,Memories,HowItWorks,About}.tsx
│   │   ├── services/{api.ts,supabaseClient.ts}
│   │   ├── styles/index.css
│   │   └── types/revive.ts
│   └── package.json
└── .env.example
```

## Running Locally

### 1. Start the Backend (FastAPI + OpenCV)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```bash
cd backend
PYTHONPATH=. .venv/bin/pytest -v
```

### 2. Start the Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

### A Glimpse of Revive
<img width="2690" height="1514" alt="image" src="https://github.com/user-attachments/assets/c6f85cbd-7810-4473-9819-9fb584a7ba71" />
