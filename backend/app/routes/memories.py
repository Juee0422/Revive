"""My Memories digital archive and album organization routes."""

from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query

from app.models.schemas import (
    AlbumCreate,
    AlbumItem,
    AlbumUpdate,
    MemoryCreate,
    MemoryItem,
    MemoryUpdate,
)
from app.services.storage import (
    create_album,
    create_memory,
    delete_album,
    delete_memory,
    list_albums,
    list_memories,
    update_album,
    update_memory,
)

router = APIRouter(prefix="/api", tags=["memories"])


@router.get("/albums", response_model=List[AlbumItem])
async def get_albums() -> List[AlbumItem]:
    return list_albums()


@router.post("/albums", response_model=AlbumItem)
async def add_album(payload: AlbumCreate) -> AlbumItem:
    return create_album(payload.name, payload.description or "")


@router.patch("/albums/{album_id}", response_model=AlbumItem)
async def rename_album(album_id: str, payload: AlbumUpdate) -> AlbumItem:
    updated = update_album(album_id, payload.name, payload.description)
    if not updated:
        raise HTTPException(status_code=404, detail="Album not found.")
    return updated


@router.delete("/albums/{album_id}")
async def remove_album(album_id: str) -> dict:
    if not delete_album(album_id):
        raise HTTPException(status_code=404, detail="Album not found.")
    return {"deleted": True, "album_id": album_id}


@router.get("/memories", response_model=List[MemoryItem])
async def get_memories(
    album_id: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
) -> List[MemoryItem]:
    return list_memories(album_id=album_id, query=q)


@router.post("/memories", response_model=MemoryItem)
async def save_memory(payload: MemoryCreate) -> MemoryItem:
    created = create_memory(payload)
    if not created:
        raise HTTPException(
            status_code=404, detail="Referenced photograph session does not exist."
        )
    return created


@router.patch("/memories/{memory_id}", response_model=MemoryItem)
async def edit_memory(memory_id: str, payload: MemoryUpdate) -> MemoryItem:
    updated = update_memory(memory_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Memory not found.")
    return updated


@router.delete("/memories/{memory_id}")
async def remove_memory(memory_id: str) -> dict:
    if not delete_memory(memory_id):
        raise HTTPException(status_code=404, detail="Memory not found.")
    return {"deleted": True, "memory_id": memory_id}
