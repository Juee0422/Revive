"""Immutable original photo storage, derived cache, and SQLite archive for My Memories."""

import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from app.models.schemas import AlbumItem, MemoryCreate, MemoryItem, MemoryUpdate

BASE_DIR = Path(__file__).resolve().parent.parent.parent
STORAGE_DIR = BASE_DIR / "storage"
ORIGINALS_DIR = STORAGE_DIR / "originals"
DERIVED_DIR = STORAGE_DIR / "derived"
DB_PATH = STORAGE_DIR / "revive.db"

DEFAULT_ALBUMS = [
    ("Childhood", "Sunlit afternoons, early birthdays, and growing-up years."),
    ("Family", "Portraits, Sunday gatherings, and generations together."),
    ("School Days", "Class photographs, sports days, and yearbook keepsakes."),
    ("Celebrations", "Weddings, holidays, and milestone moments."),
    ("Friends", "Candid laughter, trips, and everyday companionship."),
    ("Unforgettable Moments", "Cherished snapshots that hold a lifetime of feeling."),
]


def init_storage() -> None:
    ORIGINALS_DIR.mkdir(parents=True, exist_ok=True)
    DERIVED_DIR.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS photos (
                photo_id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                original_path TEXT NOT NULL,
                baseline_path TEXT,
                processed_path TEXT,
                width INTEGER NOT NULL,
                height INTEGER NOT NULL,
                icc_path TEXT,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS albums (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS memories (
                id TEXT PRIMARY KEY,
                photo_id TEXT NOT NULL,
                title TEXT NOT NULL,
                caption TEXT NOT NULL DEFAULT '',
                date_label TEXT NOT NULL DEFAULT '',
                occasion TEXT NOT NULL DEFAULT '',
                album_id TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (photo_id) REFERENCES photos(photo_id) ON DELETE CASCADE,
                FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE SET NULL
            )
            """
        )
        # Seed default vintage albums once if empty
        count = conn.execute("SELECT COUNT(*) FROM albums").fetchone()[0]
        if count == 0:
            now = datetime.now(timezone.utc).isoformat()
            for name, desc in DEFAULT_ALBUMS:
                conn.execute(
                    "INSERT INTO albums (id, name, description, created_at) VALUES (?, ?, ?, ?)",
                    (str(uuid.uuid4())[:8], name, desc, now),
                )
        conn.commit()


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def save_original_photo(
    photo_id: str,
    filename: str,
    png_bytes: bytes,
    width: int,
    height: int,
    icc_profile: Optional[bytes] = None,
) -> Path:
    orig_path = ORIGINALS_DIR / f"{photo_id}_original.png"
    orig_path.write_bytes(png_bytes)

    icc_path_str: Optional[str] = None
    if icc_profile:
        icc_path = ORIGINALS_DIR / f"{photo_id}.icc"
        icc_path.write_bytes(icc_profile)
        icc_path_str = str(icc_path)

    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO photos (photo_id, filename, original_path, width, height, icc_path, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (photo_id, filename, str(orig_path), width, height, icc_path_str, now),
        )
        conn.commit()
    return orig_path


def get_photo_record(photo_id: str) -> Optional[dict]:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM photos WHERE photo_id = ?", (photo_id,)
        ).fetchone()
    return dict(row) if row else None


def save_derived_images(
    photo_id: str,
    baseline_bytes: bytes,
    processed_bytes: bytes,
    width: int,
    height: int,
) -> tuple[Path, Path]:
    base_path = DERIVED_DIR / f"{photo_id}_baseline.png"
    proc_path = DERIVED_DIR / f"{photo_id}_processed.png"
    base_path.write_bytes(baseline_bytes)
    proc_path.write_bytes(processed_bytes)

    with _connect() as conn:
        conn.execute(
            """
            UPDATE photos SET baseline_path = ?, processed_path = ?, width = ?, height = ?
            WHERE photo_id = ?
            """,
            (str(base_path), str(proc_path), width, height, photo_id),
        )
        conn.commit()
    return base_path, proc_path


def delete_photo_record(photo_id: str) -> bool:
    rec = get_photo_record(photo_id)
    if not rec:
        return False
    for key in ("original_path", "baseline_path", "processed_path", "icc_path"):
        p = rec.get(key)
        if p and os.path.exists(p):
            try:
                os.remove(p)
            except OSError:
                pass
    with _connect() as conn:
        conn.execute("DELETE FROM memories WHERE photo_id = ?", (photo_id,))
        conn.execute("DELETE FROM photos WHERE photo_id = ?", (photo_id,))
        conn.commit()
    return True


def list_albums() -> List[AlbumItem]:
    with _connect() as conn:
        rows = conn.execute(
            """
            SELECT a.*, COUNT(m.id) AS photo_count
            FROM albums a
            LEFT JOIN memories m ON m.album_id = a.id
            GROUP BY a.id
            ORDER BY a.created_at ASC
            """
        ).fetchall()
    return [AlbumItem(**dict(r)) for r in rows]


def create_album(name: str, description: str = "") -> AlbumItem:
    album_id = str(uuid.uuid4())[:8]
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            "INSERT INTO albums (id, name, description, created_at) VALUES (?, ?, ?, ?)",
            (album_id, name.strip(), description.strip(), now),
        )
        conn.commit()
    return AlbumItem(
        id=album_id,
        name=name.strip(),
        description=description.strip(),
        created_at=now,
        photo_count=0,
    )


def update_album(
    album_id: str, name: Optional[str], description: Optional[str]
) -> Optional[AlbumItem]:
    with _connect() as conn:
        existing = conn.execute(
            "SELECT * FROM albums WHERE id = ?", (album_id,)
        ).fetchone()
        if not existing:
            return None
        new_name = name.strip() if name is not None else existing["name"]
        new_desc = description.strip() if description is not None else existing["description"]
        conn.execute(
            "UPDATE albums SET name = ?, description = ? WHERE id = ?",
            (new_name, new_desc, album_id),
        )
        conn.commit()
        count = conn.execute(
            "SELECT COUNT(*) FROM memories WHERE album_id = ?", (album_id,)
        ).fetchone()[0]
    return AlbumItem(
        id=album_id,
        name=new_name,
        description=new_desc,
        created_at=existing["created_at"],
        photo_count=count,
    )


def delete_album(album_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute("DELETE FROM albums WHERE id = ?", (album_id,))
        conn.commit()
    return cur.rowcount > 0


def list_memories(
    album_id: Optional[str] = None, query: Optional[str] = None
) -> List[MemoryItem]:
    sql = """
        SELECT m.*, a.name AS album_name, p.width, p.height
        FROM memories m
        JOIN photos p ON p.photo_id = m.photo_id
        LEFT JOIN albums a ON a.id = m.album_id
        WHERE 1=1
    """
    params: list = []
    if album_id:
        sql += " AND m.album_id = ?"
        params.append(album_id)
    if query and query.strip():
        q = f"%{query.strip().lower()}%"
        sql += " AND (LOWER(m.title) LIKE ? OR LOWER(m.caption) LIKE ? OR LOWER(m.occasion) LIKE ? OR LOWER(m.date_label) LIKE ?)"
        params.extend([q, q, q, q])
    sql += " ORDER BY m.created_at DESC"

    with _connect() as conn:
        rows = conn.execute(sql, params).fetchall()

    items: List[MemoryItem] = []
    for r in rows:
        pid = r["photo_id"]
        items.append(
            MemoryItem(
                id=r["id"],
                photo_id=pid,
                title=r["title"],
                caption=r["caption"],
                date_label=r["date_label"],
                occasion=r["occasion"],
                album_id=r["album_id"],
                album_name=r["album_name"],
                original_url=f"/api/photo/{pid}/original",
                processed_url=f"/api/photo/{pid}",
                width=r["width"],
                height=r["height"],
                created_at=r["created_at"],
            )
        )
    return items


def create_memory(payload: MemoryCreate) -> Optional[MemoryItem]:
    rec = get_photo_record(payload.photo_id)
    if not rec:
        return None
    mem_id = str(uuid.uuid4())[:10]
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO memories (id, photo_id, title, caption, date_label, occasion, album_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                mem_id,
                payload.photo_id,
                payload.title.strip(),
                payload.caption.strip(),
                payload.date_label.strip(),
                payload.occasion.strip(),
                payload.album_id,
                now,
            ),
        )
        conn.commit()
    items = list_memories()
    return next((m for m in items if m.id == mem_id), None)


def update_memory(mem_id: str, payload: MemoryUpdate) -> Optional[MemoryItem]:
    with _connect() as conn:
        existing = conn.execute(
            "SELECT * FROM memories WHERE id = ?", (mem_id,)
        ).fetchone()
        if not existing:
            return None
        title = payload.title.strip() if payload.title is not None else existing["title"]
        caption = payload.caption.strip() if payload.caption is not None else existing["caption"]
        date_label = payload.date_label.strip() if payload.date_label is not None else existing["date_label"]
        occasion = payload.occasion.strip() if payload.occasion is not None else existing["occasion"]
        album_id = payload.album_id if payload.album_id is not None else existing["album_id"]
        if album_id == "":
            album_id = None
        conn.execute(
            """
            UPDATE memories SET title = ?, caption = ?, date_label = ?, occasion = ?, album_id = ?
            WHERE id = ?
            """,
            (title, caption, date_label, occasion, album_id, mem_id),
        )
        conn.commit()
    items = list_memories()
    return next((m for m in items if m.id == mem_id), None)


def delete_memory(mem_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute("DELETE FROM memories WHERE id = ?", (mem_id,))
        conn.commit()
    return cur.rowcount > 0
