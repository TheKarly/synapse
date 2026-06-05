"""
Слой данных Synapse на SQLite.

Особенности:
- полнотекстовый поиск через FTS5 (с аккуратным фолбэком на LIKE,
  если сборка SQLite собрана без FTS5);
- триггеры синхронизации внешнего FTS5-индекса с таблицей notes;
- путь к БД переопределяется переменной окружения SYNAPSE_DB (удобно для тестов).
"""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

_DEFAULT = Path(__file__).resolve().parent.parent / "synapse.db"

# Доступен ли FTS5 в текущей сборке SQLite — определяется при init()
HAS_FTS5 = False


def db_path() -> Path:
    env = os.environ.get("SYNAPSE_DB")
    return Path(env) if env else _DEFAULT


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(db_path())
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def _fts5_available(conn: sqlite3.Connection) -> bool:
    try:
        conn.execute("CREATE VIRTUAL TABLE IF NOT EXISTS _fts_probe USING fts5(x)")
        conn.execute("DROP TABLE IF EXISTS _fts_probe")
        return True
    except sqlite3.OperationalError:
        return False


def init_db() -> None:
    """Создаёт таблицы и (если возможно) FTS5-индекс с триггерами."""
    global HAS_FTS5
    with get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS notes (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                title      TEXT NOT NULL,
                body       TEXT NOT NULL DEFAULT '',
                tags       TEXT NOT NULL DEFAULT '[]',   -- JSON-массив строк
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )

        HAS_FTS5 = _fts5_available(conn)
        if HAS_FTS5:
            conn.execute(
                """
                CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
                    title, body,
                    content='notes', content_rowid='id',
                    tokenize='unicode61'
                )
                """
            )
            # Триггеры держат FTS-индекс в синхроне с таблицей notes
            conn.executescript(
                """
                CREATE TRIGGER IF NOT EXISTS notes_ai AFTER INSERT ON notes BEGIN
                    INSERT INTO notes_fts(rowid, title, body)
                    VALUES (new.id, new.title, new.body);
                END;
                CREATE TRIGGER IF NOT EXISTS notes_ad AFTER DELETE ON notes BEGIN
                    INSERT INTO notes_fts(notes_fts, rowid, title, body)
                    VALUES ('delete', old.id, old.title, old.body);
                END;
                CREATE TRIGGER IF NOT EXISTS notes_au AFTER UPDATE ON notes BEGIN
                    INSERT INTO notes_fts(notes_fts, rowid, title, body)
                    VALUES ('delete', old.id, old.title, old.body);
                    INSERT INTO notes_fts(rowid, title, body)
                    VALUES (new.id, new.title, new.body);
                END;
                """
            )


def reset_db() -> None:
    """Полностью очищает БД (используется в тестах)."""
    with get_conn() as conn:
        conn.executescript(
            "DROP TABLE IF EXISTS notes_fts;"
            "DROP TRIGGER IF EXISTS notes_ai;"
            "DROP TRIGGER IF EXISTS notes_ad;"
            "DROP TRIGGER IF EXISTS notes_au;"
            "DROP TABLE IF EXISTS notes;"
        )
    init_db()
