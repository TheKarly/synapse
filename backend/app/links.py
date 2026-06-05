"""Разбор вики-ссылок вида [[Заголовок заметки]] в теле Markdown."""

from __future__ import annotations

import re

_WIKILINK_RE = re.compile(r"\[\[([^\[\]|]+?)(?:\|[^\[\]]+)?\]\]")


def extract_wikilinks(text: str) -> list[str]:
    """
    Возвращает список заголовков, на которые ссылается текст.

    Поддерживает синтаксис [[Заголовок]] и [[Заголовок|алиас]].
    Регистр сохраняется, дубликаты убираются (с сохранением порядка).
    """
    seen: dict[str, None] = {}
    for match in _WIKILINK_RE.finditer(text or ""):
        title = match.group(1).strip()
        if title:
            seen.setdefault(title, None)
    return list(seen.keys())
