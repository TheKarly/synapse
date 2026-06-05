import { useMemo } from 'react';
import { renderMarkdown } from '../markdown.js';

/**
 * Рендер Markdown-предпросмотра.
 * Клики по [[вики-ссылкам]] перехватываются делегированием и открывают
 * (или создают) соответствующую заметку.
 */
export default function Preview({ markdown, onOpenTitle }) {
  const html = useMemo(() => renderMarkdown(markdown), [markdown]);

  const handleClick = (e) => {
    const link = e.target.closest('a.wikilink');
    if (link) {
      e.preventDefault();
      const title = link.getAttribute('data-title');
      if (title) onOpenTitle(title);
    }
  };

  if (!markdown?.trim()) {
    return <p className="text-sm italic text-slate-600">Предпросмотр появится здесь…</p>;
  }

  return (
    <div
      className="prose-note"
      onClick={handleClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
