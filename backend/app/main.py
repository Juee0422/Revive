"""REVIVE FastAPI backend entry point."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import memories, photo, scan
from app.services.storage import init_storage


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_storage()
    yield


app = FastAPI(
    title="REVIVE — Photo Digitization & Preservation Engine",
    version="1.0.0",
    description="Deterministic, identity-preserving printed photograph digitization and restoration API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "X-Image-Width", "X-Image-Height", "X-File-Size-Bytes"],
)

app.include_router(scan.router)
app.include_router(photo.router)
app.include_router(memories.router)


@app.get("/api/health")
async def health() -> dict:
    return {"status": "ok", "service": "revive-backend"}
