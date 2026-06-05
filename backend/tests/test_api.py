"""Интеграционные тесты Synapse API на изолированной временной БД."""

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("SYNAPSE_DB", str(tmp_path / "test.db"))
    from app.main import app

    # Контекст-менеджер запускает lifespan: init_db + посев seed-заметок
    with TestClient(app) as c:
        yield c


def _id_by_title(client, title):
    notes = client.get("/api/notes").json()
    return next(n["id"] for n in notes if n["title"] == title)


def test_seed_loaded(client):
    notes = client.get("/api/notes").json()
    assert len(notes) >= 10
    titles = {n["title"] for n in notes}
    assert "Граф знаний" in titles


def test_crud_cycle(client):
    # create
    r = client.post(
        "/api/notes",
        json={"title": "Тестовая заметка", "body": "тело [[Граф знаний]]", "tags": ["t"]},
    )
    assert r.status_code == 201
    note = r.json()
    nid = note["id"]
    assert note["tags"] == ["t"]

    # read
    assert client.get(f"/api/notes/{nid}").json()["title"] == "Тестовая заметка"

    # update
    r = client.put(f"/api/notes/{nid}", json={"title": "Обновлено"})
    assert r.json()["title"] == "Обновлено"
    assert r.json()["body"] == "тело [[Граф знаний]]"  # тело не затёрто

    # delete
    assert client.delete(f"/api/notes/{nid}").status_code == 204
    assert client.get(f"/api/notes/{nid}").status_code == 404


def test_search(client):
    found = client.get("/api/notes", params={"q": "граф"}).json()
    assert any("Граф" in n["title"] for n in found)


def test_tag_filter(client):
    tagged = client.get("/api/notes", params={"tag": "функции"}).json()
    assert len(tagged) >= 1
    assert all("функции" in n["tags"] for n in tagged)


def test_backlinks(client):
    gid = _id_by_title(client, "Граф знаний")
    back = client.get(f"/api/notes/{gid}/backlinks").json()
    # На «Граф знаний» ссылаются несколько seed-заметок
    assert len(back) >= 1
    assert all(isinstance(b["title"], str) for b in back)


def test_related(client):
    gid = _id_by_title(client, "Граф знаний")
    rel = client.get(f"/api/notes/{gid}/related", params={"limit": 3}).json()
    assert len(rel) >= 1
    # отсортированы по убыванию близости и score в (0, 1]
    scores = [x["score"] for x in rel]
    assert scores == sorted(scores, reverse=True)
    assert all(0 < s <= 1 for s in scores)


def test_graph(client):
    g = client.get("/api/graph").json()
    notes = client.get("/api/notes").json()
    assert len(g["nodes"]) == len(notes)
    assert len(g["edges"]) > 0
    assert all("degree" in n for n in g["nodes"])


def test_graph_with_similarity(client):
    base = client.get("/api/graph").json()
    enriched = client.get("/api/graph", params={"include_similar": "true"}).json()
    # смысловые рёбра добавляют связи поверх вики-ссылок
    assert len(enriched["edges"]) >= len(base["edges"])
    assert any(e["kind"] == "similar" for e in enriched["edges"])


def test_stats(client):
    s = client.get("/api/stats").json()
    assert s["notes"] >= 10
    assert s["links"] > 0
    assert "orphans" in s
    # links должны считаться по ВИКИ-ссылкам (без «похожих»),
    # т.е. совпадать с рёбрами графа по умолчанию
    g = client.get("/api/graph").json()
    assert s["links"] == len(g["edges"])
