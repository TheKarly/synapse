"""
Synapse API — сетевой «второй мозг».

Запуск:
    uvicorn app.main:app --reload
Документация: http://127.0.0.1:8000/docs
"""

from __future__ import annotations

import json
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from . import database, similarity
from .links import extract_wikilinks
from .schemas import (
    GraphEdge,
    GraphNode,
    GraphOut,
    NoteCreate,
    NoteOut,
    NoteSummary,
    NoteUpdate,
    Stats,
)
from .seed import SEED_NOTES


# ---------- Утилиты ----------------------------------------------------------
def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _loads_tags(raw: str) -> list[str]:
    try:
        value = json.loads(raw)
        return value if isinstance(value, list) else []
    except (json.JSONDecodeError, TypeError):
        return []


def _dumps_tags(tags: list[str]) -> str:
    # нормализуем: обрезаем, убираем пустые и дубликаты с сохранением порядка
    seen: dict[str, None] = {}
    for t in tags or []:
        t = t.strip()
        if t:
            seen.setdefault(t, None)
    return json.dumps(list(seen.keys()), ensure_ascii=False)


def _row_to_note(row) -> NoteOut:
    return NoteOut(
        id=row["id"],
        title=row["title"],
        body=row["body"],
        tags=_loads_tags(row["tags"]),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def _snippet(body: str, limit: int = 140) -> str:
    text = " ".join((body or "").split())
    return text[:limit] + ("…" if len(text) > limit else "")


def _insert_note(conn, title: str, body: str, tags: list[str]) -> int:
    ts = _now()
    cur = conn.execute(
        "INSERT INTO notes (title, body, tags, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?)",
        (title, body, _dumps_tags(tags), ts, ts),
    )
    return cur.lastrowid


# ---------- Жизненный цикл ---------------------------------------------------
@asynccontextmanager
async def lifespan(_: FastAPI):
    database.init_db()
    # Заполняем стартовыми заметками, если база пуста
    with database.get_conn() as conn:
        count = conn.execute("SELECT COUNT(*) FROM notes").fetchone()[0]
        if count == 0:
            for title, tags, body in SEED_NOTES:
                _insert_note(conn, title, body, tags)
    yield


app = FastAPI(
    title="Synapse API",
    description="Сетевой «второй мозг»: заметки, вики-ссылки, граф знаний и поиск.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS для локальной разработки фронтенда (Vite)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Заметки: CRUD ----------------------------------------------------
@app.get("/api/notes", response_model=list[NoteSummary], tags=["notes"])
def list_notes(
    q: str | None = Query(default=None, description="полнотекстовый поиск"),
    tag: str | None = Query(default=None, description="фильтр по тегу"),
):
    with database.get_conn() as conn:
        if q:
            rows = _search(conn, q)
        else:
            rows = conn.execute(
                "SELECT * FROM notes ORDER BY updated_at DESC"
            ).fetchall()

    notes = [_row_to_note(r) for r in rows]
    if tag:
        notes = [n for n in notes if tag in n.tags]
    return [
        NoteSummary(id=n.id, title=n.title, tags=n.tags, snippet=_snippet(n.body))
        for n in notes
    ]


@app.post("/api/notes", response_model=NoteOut, status_code=201, tags=["notes"])
def create_note(payload: NoteCreate):
    with database.get_conn() as conn:
        note_id = _insert_note(conn, payload.title.strip(), payload.body, payload.tags)
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
    return _row_to_note(row)


@app.get("/api/notes/{note_id}", response_model=NoteOut, tags=["notes"])
def get_note(note_id: int):
    with database.get_conn() as conn:
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Заметка не найдена")
    return _row_to_note(row)


@app.put("/api/notes/{note_id}", response_model=NoteOut, tags=["notes"])
def update_note(note_id: int, payload: NoteUpdate):
    with database.get_conn() as conn:
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Заметка не найдена")

        title = payload.title.strip() if payload.title is not None else row["title"]
        body = payload.body if payload.body is not None else row["body"]
        tags = (
            _dumps_tags(payload.tags) if payload.tags is not None else row["tags"]
        )
        conn.execute(
            "UPDATE notes SET title = ?, body = ?, tags = ?, updated_at = ? "
            "WHERE id = ?",
            (title, body, tags, _now(), note_id),
        )
        row = conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
    return _row_to_note(row)


@app.delete("/api/notes/{note_id}", status_code=204, tags=["notes"])
def delete_note(note_id: int):
    with database.get_conn() as conn:
        cur = conn.execute("DELETE FROM notes WHERE id = ?", (note_id,))
        if cur.rowcount == 0:
            raise HTTPException(404, "Заметка не найдена")


# ---------- Поиск ------------------------------------------------------------
def _search(conn, q: str):
    """Полнотекстовый поиск: FTS5, если доступен, иначе LIKE."""
    if database.HAS_FTS5:
        # Превращаем запрос в префиксный MATCH: "идея" -> "идея*"
        terms = [t for t in q.replace('"', " ").split() if t]
        if not terms:
            return []
        match = " ".join(f'"{t}"*' for t in terms)
        try:
            return conn.execute(
                "SELECT n.* FROM notes_fts f JOIN notes n ON n.id = f.rowid "
                "WHERE notes_fts MATCH ? ORDER BY rank",
                (match,),
            ).fetchall()
        except Exception:
            pass  # fallback ниже
    like = f"%{q}%"
    return conn.execute(
        "SELECT * FROM notes WHERE title LIKE ? OR body LIKE ? "
        "ORDER BY updated_at DESC",
        (like, like),
    ).fetchall()


# ---------- Связи: бэклинки и похожие ---------------------------------------
def _title_index(conn) -> dict[str, int]:
    """Сопоставление нормализованного заголовка -> id заметки."""
    rows = conn.execute("SELECT id, title FROM notes").fetchall()
    return {r["title"].strip().lower(): r["id"] for r in rows}


@app.get("/api/notes/{note_id}/backlinks", response_model=list[NoteSummary], tags=["links"])
def backlinks(note_id: int):
    with database.get_conn() as conn:
        target = conn.execute(
            "SELECT title FROM notes WHERE id = ?", (note_id,)
        ).fetchone()
        if not target:
            raise HTTPException(404, "Заметка не найдена")
        target_title = target["title"].strip().lower()

        rows = conn.execute("SELECT * FROM notes WHERE id != ?", (note_id,)).fetchall()

    result = []
    for r in rows:
        linked = {t.strip().lower() for t in extract_wikilinks(r["body"])}
        if target_title in linked:
            result.append(
                NoteSummary(
                    id=r["id"],
                    title=r["title"],
                    tags=_loads_tags(r["tags"]),
                    snippet=_snippet(r["body"]),
                )
            )
    return result


@app.get("/api/notes/{note_id}/related", response_model=list[NoteSummary], tags=["links"])
def related_notes(note_id: int, limit: int = Query(default=5, ge=1, le=20)):
    with database.get_conn() as conn:
        rows = conn.execute("SELECT * FROM notes").fetchall()
    by_id = {r["id"]: r for r in rows}
    if note_id not in by_id:
        raise HTTPException(404, "Заметка не найдена")

    docs = {
        r["id"]: similarity.merge_texts(r["title"], r["body"], _loads_tags(r["tags"]))
        for r in rows
    }
    ranked = similarity.related(note_id, docs, top_k=limit)
    out = []
    for rid, score in ranked:
        r = by_id[rid]
        out.append(
            NoteSummary(
                id=rid,
                title=r["title"],
                tags=_loads_tags(r["tags"]),
                snippet=_snippet(r["body"]),
                score=round(score, 3),
            )
        )
    return out


# ---------- Граф знаний ------------------------------------------------------
@app.get("/api/graph", response_model=GraphOut, tags=["graph"])
def graph(include_similar: bool = Query(default=False)):
    # Роут — тонкая обёртка над чистым хелпером (его же зовёт /api/stats).
    return _build_graph(include_similar)


def _build_graph(include_similar: bool = False) -> GraphOut:
    with database.get_conn() as conn:
        rows = conn.execute("SELECT * FROM notes").fetchall()

    title_to_id = {r["title"].strip().lower(): r["id"] for r in rows}
    degree: dict[int, int] = {r["id"]: 0 for r in rows}
    edges: list[GraphEdge] = []
    seen_pairs: set[tuple[int, int]] = set()

    # Рёбра из вики-ссылок
    for r in rows:
        src = r["id"]
        for title in extract_wikilinks(r["body"]):
            tgt = title_to_id.get(title.strip().lower())
            if tgt and tgt != src:
                key = (min(src, tgt), max(src, tgt))
                if key in seen_pairs:
                    continue
                seen_pairs.add(key)
                edges.append(GraphEdge(source=src, target=tgt, kind="link"))
                degree[src] += 1
                degree[tgt] += 1

    # Дополнительные рёбра по смысловой близости (опционально)
    if include_similar:
        docs = {
            r["id"]: similarity.merge_texts(
                r["title"], r["body"], _loads_tags(r["tags"])
            )
            for r in rows
        }
        for a, b, score in similarity.all_pairs(docs, threshold=0.15):
            key = (min(a, b), max(a, b))
            if key in seen_pairs:
                continue
            seen_pairs.add(key)
            edges.append(GraphEdge(source=a, target=b, kind="similar", weight=score))
            degree[a] += 1
            degree[b] += 1

    nodes = [
        GraphNode(
            id=r["id"],
            title=r["title"],
            tags=_loads_tags(r["tags"]),
            degree=degree[r["id"]],
        )
        for r in rows
    ]
    return GraphOut(nodes=nodes, edges=edges)


# ---------- Теги и статистика -----------------------------------------------
@app.get("/api/tags", response_model=list[str], tags=["meta"])
def tags():
    with database.get_conn() as conn:
        rows = conn.execute("SELECT tags FROM notes").fetchall()
    counter: dict[str, int] = {}
    for r in rows:
        for t in _loads_tags(r["tags"]):
            counter[t] = counter.get(t, 0) + 1
    return sorted(counter, key=lambda t: (-counter[t], t))


@app.get("/api/stats", response_model=Stats, tags=["meta"])
def stats():
    g = _build_graph(include_similar=False)
    linked_ids = {e.source for e in g.edges} | {e.target for e in g.edges}
    return Stats(
        notes=len(g.nodes),
        links=len(g.edges),
        tags=len(tags()),
        orphans=sum(1 for n in g.nodes if n.id not in linked_ids),
    )


@app.get("/", include_in_schema=False)
def root():
    return {
        "name": "Synapse API",
        "docs": "/docs",
        "endpoints": ["/api/notes", "/api/graph", "/api/stats", "/api/tags"],
    }
