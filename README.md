# 🧠 Synapse — сетевой «второй мозг»

Fullstack-приложение для заметок, где записи превращаются в **живой граф знаний**.
Связывайте мысли через `[[вики-ссылки]]`, ищите мгновенно, находите неочевидные
связи — и наблюдайте, как ваша база знаний оживает в виде интерактивного графа.

> Флагманский pet-проект, демонстрирующий весь fullstack-стек: **Python/FastAPI**
> на бэкенде и **React** на фронтенде, с реальными алгоритмами (полнотекстовый
> поиск, TF-IDF, физическая симуляция графа).

## ✨ Возможности

- 🕸 **Интерактивный граф знаний** — force-directed визуализация на canvas с
  собственной физикой: узлы отталкиваются, рёбра-пружины стягивают, можно
  таскать, зумить, наводить (подсветка соседей) и кликать для перехода.
- 🔗 **Вики-ссылки `[[Заголовок]]`** — кликабельны прямо в предпросмотре, с
  автоматическими **бэклинками** (связи в обе стороны).
- 🔍 **Полнотекстовый поиск** через SQLite **FTS5** (с фолбэком на LIKE).
- ⚡ **«Похожие заметки»** — семантическая близость через **TF-IDF + косинус**,
  посчитанная на чистом Python, без внешних API.
- ⌘ **Командная палитра** (Ctrl/Cmd+K) — мгновенный поиск, переход и создание.
- ✍️ **Markdown-редактор** с живым предпросмотром (edit / split / preview) и
  **автосохранением**.
- 🏷 Теги, фильтрация, статистика (заметки, связи, «сироты» без связей).
- 🌙 Тёмная тема, адаптивная вёрстка, плавные анимации (Framer Motion).

## 🏗 Архитектура

```
synapse/
├─ backend/                 # FastAPI + SQLite (FTS5)
│  ├─ app/
│  │  ├─ main.py            # REST API: notes, graph, search, backlinks, related
│  │  ├─ database.py        # SQLite + FTS5 с триггерами синхронизации
│  │  ├─ similarity.py      # TF-IDF + косинусная близость (чистый Python)
│  │  ├─ links.py           # разбор [[вики-ссылок]]
│  │  ├─ schemas.py         # Pydantic-схемы
│  │  └─ seed.py            # связанные стартовые заметки
│  └─ tests/                # 9 тестов (pytest + TestClient)
└─ frontend/                # React + Vite + Tailwind + Framer Motion
   └─ src/
      ├─ components/
      │  ├─ GraphView.jsx   # граф на canvas с физикой ← «сердце» проекта
      │  ├─ Editor.jsx      # Markdown-редактор с автосохранением
      │  ├─ Preview.jsx     # рендер Markdown + кликабельные вики-ссылки
      │  ├─ Sidebar.jsx     # поиск, теги, список
      │  ├─ RightRail.jsx   # бэклинки + похожие
      │  ├─ CommandPalette.jsx
      │  └─ TopBar.jsx
      ├─ api.js · markdown.js · App.jsx
      └─ ...
```

## 🚀 Запуск

**1. Бэкенд** (порт 8000):

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # Linux/macOS
pip install -r requirements.txt
uvicorn app.main:app --reload
```

При первом запуске база заполняется связанными демо-заметками, так что граф
сразу выглядит живым. Документация API: <http://127.0.0.1:8000/docs>.

**2. Фронтенд** (порт 5190, проксирует `/api` на бэкенд):

```bash
cd frontend
npm install
npm run dev
```

Открыть: <http://localhost:5190>

## 🔌 API (основное)

| Метод | Путь | Описание |
| ----- | ---- | -------- |
| GET | `/api/notes?q=&tag=` | список / поиск заметок |
| POST/PUT/DELETE | `/api/notes/{id}` | CRUD |
| GET | `/api/notes/{id}/backlinks` | обратные ссылки |
| GET | `/api/notes/{id}/related` | похожие (TF-IDF) |
| GET | `/api/graph?include_similar=` | узлы и рёбра графа |
| GET | `/api/tags` · `/api/stats` | теги и статистика |

## 🧪 Тесты

```bash
cd backend
pip install -r requirements-dev.txt
pytest -q
```

## 🛠 Стек
Python 3.11+ · FastAPI · SQLite/FTS5 · Pydantic v2 · pytest ·
React 18 · Vite 5 · Tailwind CSS · Framer Motion · marked
