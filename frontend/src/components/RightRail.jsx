import { useEffect, useState } from 'react';
import { FiArrowLeft, FiZap } from 'react-icons/fi';
import { api } from '../api.js';

/**
 * Правая панель связей активной заметки:
 * — бэклинки (кто ссылается сюда);
 * — похожие заметки (по смысловой близости, TF-IDF).
 */
export default function RightRail({ noteId, version, onOpen }) {
  const [backlinks, setBacklinks] = useState([]);
  const [related, setRelated] = useState([]);

  useEffect(() => {
    let alive = true;
    if (!noteId) {
      setBacklinks([]);
      setRelated([]);
      return;
    }
    Promise.all([api.backlinks(noteId), api.related(noteId)])
      .then(([b, r]) => {
        if (alive) {
          setBacklinks(b);
          setRelated(r);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [noteId, version]);

  return (
    <aside className="hidden w-72 shrink-0 flex-col overflow-y-auto border-l border-line bg-panel/40 p-4 lg:flex">
      <Section
        icon={<FiArrowLeft className="h-4 w-4 text-electric-blue" />}
        title="Бэклинки"
        count={backlinks.length}
        items={backlinks}
        empty="Сюда пока никто не ссылается"
        onOpen={onOpen}
      />

      <Section
        icon={<FiZap className="h-4 w-4 text-emerald-glow" />}
        title="Похожие заметки"
        count={related.length}
        items={related}
        empty="Нет близких по смыслу"
        onOpen={onOpen}
        showScore
      />
    </aside>
  );
}

function Section({ icon, title, count, items, empty, onOpen, showScore }) {
  return (
    <div className="mb-6">
      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
        {icon}
        {title}
        <span className="rounded-full bg-white/5 px-1.5 text-[10px]">{count}</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-xs text-slate-600">{empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((it) => (
            <li key={it.id}>
              <button
                onClick={() => onOpen(it.id)}
                className="group block w-full rounded-lg border border-line bg-card px-3 py-2 text-left transition-colors hover:border-emerald-glow/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm text-slate-200 group-hover:text-emerald-glow">
                    {it.title}
                  </span>
                  {showScore && it.score != null && (
                    <span className="shrink-0 font-mono text-[10px] text-emerald-glow/70">
                      {Math.round(it.score * 100)}%
                    </span>
                  )}
                </div>
                {it.snippet && (
                  <p className="mt-0.5 truncate text-xs text-slate-500">{it.snippet}</p>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
