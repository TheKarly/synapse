import { useEffect, useRef, useState } from 'react';
import { FiTrash2, FiEye, FiColumns, FiEdit2, FiCheck, FiLoader } from 'react-icons/fi';
import { useDebouncedCallback } from '../hooks/useDebounce.js';
import Preview from './Preview.jsx';

/**
 * Центральный редактор заметки: заголовок, теги, Markdown-тело,
 * живой предпросмотр и автосохранение.
 */
export default function Editor({ note, onSave, onDelete, onOpenTitle }) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [tags, setTags] = useState(note.tags);
  const [tagInput, setTagInput] = useState('');
  const [mode, setMode] = useState('split'); // 'edit' | 'split' | 'preview'
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);

  const firstRun = useRef(true);

  const debouncedSave = useDebouncedCallback(async (patch) => {
    await onSave(patch);
    setSaving(false);
    setSavedAt(Date.now());
  }, 700);

  // Автосохранение при изменениях (кроме первого рендера)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    setSaving(true);
    debouncedSave({ title: title.trim() || 'Без названия', body, tags });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, body, tags]);

  const addTag = (raw) => {
    const t = raw.trim().replace(/,$/, '');
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagInput('');
  };

  const onTagKey = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(tagInput);
    } else if (e.key === 'Backspace' && !tagInput && tags.length) {
      setTags(tags.slice(0, -1));
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Шапка редактора */}
      <div className="flex items-center gap-3 border-b border-line px-5 py-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Заголовок"
          className="flex-1 bg-transparent text-xl font-bold text-white outline-none placeholder:text-slate-600"
        />

        <SaveBadge saving={saving} savedAt={savedAt} />

        {/* Режим отображения */}
        <div className="flex rounded-lg border border-line p-0.5">
          <ModeBtn active={mode === 'edit'} onClick={() => setMode('edit')} icon={FiEdit2} />
          <ModeBtn active={mode === 'split'} onClick={() => setMode('split')} icon={FiColumns} />
          <ModeBtn active={mode === 'preview'} onClick={() => setMode('preview')} icon={FiEye} />
        </div>

        <button
          onClick={() => {
            if (confirm(`Удалить заметку «${note.title}»?`)) onDelete();
          }}
          className="rounded-lg border border-line p-2 text-slate-400 transition-colors hover:border-red-500/50 hover:text-red-400"
          title="Удалить"
        >
          <FiTrash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Теги */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-5 py-2">
        {tags.map((t) => (
          <span
            key={t}
            className="flex items-center gap-1 rounded-full bg-electric-blue/15 px-2 py-0.5 text-xs text-electric-blue"
          >
            #{t}
            <button
              onClick={() => setTags(tags.filter((x) => x !== t))}
              className="text-electric-blue/70 hover:text-white"
            >
              ×
            </button>
          </span>
        ))}
        <input
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={onTagKey}
          onBlur={() => tagInput && addTag(tagInput)}
          placeholder="+ тег"
          className="w-20 bg-transparent text-xs outline-none placeholder:text-slate-600"
        />
      </div>

      {/* Тело: редактор и/или предпросмотр */}
      <div className="flex flex-1 overflow-hidden">
        {mode !== 'preview' && (
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Пишите в Markdown. Связывайте заметки через [[Заголовок]]…"
            spellCheck={false}
            className={`h-full resize-none bg-transparent p-5 font-mono text-sm leading-relaxed text-slate-200 outline-none placeholder:text-slate-600 ${
              mode === 'split' ? 'w-1/2 border-r border-line' : 'w-full'
            }`}
          />
        )}
        {mode !== 'edit' && (
          <div className={`h-full overflow-y-auto p-5 ${mode === 'split' ? 'w-1/2' : 'mx-auto w-full max-w-3xl'}`}>
            <Preview markdown={body} onOpenTitle={onOpenTitle} />
          </div>
        )}
      </div>
    </div>
  );
}

function SaveBadge({ saving, savedAt }) {
  if (saving)
    return (
      <span className="flex items-center gap-1 text-xs text-slate-500">
        <FiLoader className="h-3 w-3 animate-spin" /> сохранение…
      </span>
    );
  if (savedAt)
    return (
      <span className="flex items-center gap-1 text-xs text-emerald-glow/80">
        <FiCheck className="h-3 w-3" /> сохранено
      </span>
    );
  return null;
}

function ModeBtn({ active, onClick, icon: Icon }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md p-1.5 transition-colors ${
        active ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'
      }`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
