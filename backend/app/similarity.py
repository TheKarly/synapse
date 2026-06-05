"""
«Похожие заметки» через TF-IDF + косинусную близость.

Реализовано на чистом Python (стандартная библиотека) — без numpy/sklearn,
чтобы зависимости оставались лёгкими. Для масштаба «персональной базы знаний»
(сотни–тысячи заметок) этого более чем достаточно.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from typing import Iterable

# Токены: латиница и кириллица, длиной от 3 символов
_TOKEN_RE = re.compile(r"[A-Za-zА-Яа-яЁё0-9]{3,}")

# Очень короткий стоп-список (рус/англ), чтобы не зашумлять близость
_STOP = {
    "the", "and", "for", "you", "your", "with", "this", "that", "are", "was",
    "это", "как", "что", "для", "или", "его", "так", "все", "она", "они",
    "был", "быть", "можно", "если", "чтобы", "также", "при", "над",
}


def _tokenize(text: str) -> list[str]:
    return [
        t for t in (w.lower() for w in _TOKEN_RE.findall(text or ""))
        if t not in _STOP
    ]


def _tfidf_vectors(docs: dict[int, str]) -> dict[int, dict[str, float]]:
    """Строит нормированные TF-IDF векторы для набора документов."""
    tokenized = {doc_id: _tokenize(text) for doc_id, text in docs.items()}
    n_docs = max(len(tokenized), 1)

    # Document frequency
    df: Counter[str] = Counter()
    for tokens in tokenized.values():
        df.update(set(tokens))

    vectors: dict[int, dict[str, float]] = {}
    for doc_id, tokens in tokenized.items():
        if not tokens:
            vectors[doc_id] = {}
            continue
        tf = Counter(tokens)
        length = len(tokens)
        vec: dict[str, float] = {}
        for term, count in tf.items():
            idf = math.log((1 + n_docs) / (1 + df[term])) + 1.0
            vec[term] = (count / length) * idf
        # L2-нормализация
        norm = math.sqrt(sum(v * v for v in vec.values())) or 1.0
        vectors[doc_id] = {term: v / norm for term, v in vec.items()}
    return vectors


def _cosine(a: dict[str, float], b: dict[str, float]) -> float:
    if not a or not b:
        return 0.0
    # Идём по меньшему словарю
    if len(a) > len(b):
        a, b = b, a
    return sum(weight * b.get(term, 0.0) for term, weight in a.items())


def related(
    target_id: int,
    docs: dict[int, str],
    top_k: int = 5,
) -> list[tuple[int, float]]:
    """
    Возвращает [(note_id, score), ...] — самые близкие к target_id документы,
    отсортированные по убыванию близости (score в диапазоне 0..1).
    """
    if target_id not in docs:
        return []
    vectors = _tfidf_vectors(docs)
    target = vectors[target_id]
    scores = [
        (doc_id, _cosine(target, vec))
        for doc_id, vec in vectors.items()
        if doc_id != target_id
    ]
    scores = [s for s in scores if s[1] > 0.01]
    scores.sort(key=lambda x: x[1], reverse=True)
    return scores[:top_k]


def all_pairs(docs: dict[int, str], threshold: float = 0.12) -> list[tuple[int, int, float]]:
    """
    Все пары заметок с близостью выше порога — для «умных» рёбер графа.
    Возвращает [(id_a, id_b, score)] с id_a < id_b.
    """
    vectors = _tfidf_vectors(docs)
    ids = sorted(vectors.keys())
    edges: list[tuple[int, int, float]] = []
    for i, a in enumerate(ids):
        for b in ids[i + 1 :]:
            score = _cosine(vectors[a], vectors[b])
            if score >= threshold:
                edges.append((a, b, round(score, 3)))
    return edges


def merge_texts(title: str, body: str, tags: Iterable[str]) -> str:
    """Текст для индексации: заголовок весит больше (повторяем), плюс теги."""
    return f"{title} {title} {' '.join(tags)} {body}"
