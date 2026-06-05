"""Pydantic-схемы Synapse."""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class NoteBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    body: str = ""
    tags: list[str] = Field(default_factory=list)


class NoteCreate(NoteBase):
    pass


class NoteUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    body: Optional[str] = None
    tags: Optional[list[str]] = None


class NoteOut(NoteBase):
    id: int
    created_at: str
    updated_at: str


class NoteSummary(BaseModel):
    """Краткое представление для списков, бэклинков и «похожих»."""

    id: int
    title: str
    tags: list[str] = Field(default_factory=list)
    snippet: str = ""
    score: Optional[float] = None  # заполняется для «похожих»


class GraphNode(BaseModel):
    id: int
    title: str
    tags: list[str]
    degree: int  # число связей (для размера узла в графе)


class GraphEdge(BaseModel):
    source: int
    target: int
    kind: str  # 'link' (вики-ссылка) | 'similar' (по близости)
    weight: float = 1.0


class GraphOut(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]


class Stats(BaseModel):
    notes: int
    links: int
    tags: int
    orphans: int  # заметки без единой связи
