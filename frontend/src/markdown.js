import { marked } from 'marked';

marked.setOptions({ breaks: true, gfm: true });

const escapeAttr = (s) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * Рендерит Markdown в HTML и превращает [[вики-ссылки]] в кликабельные
 * якоря с data-атрибутом (обрабатываются делегированием в Preview).
 */
export function renderMarkdown(text) {
  const html = marked.parse(text || '');
  return html.replace(
    /\[\[([^\]|]+?)(?:\|([^\]]+))?\]\]/g,
    (_, title, alias) => {
      const t = title.trim();
      const label = (alias || title).trim();
      return `<a href="#" class="wikilink" data-title="${escapeAttr(t)}">${label}</a>`;
    }
  );
}
