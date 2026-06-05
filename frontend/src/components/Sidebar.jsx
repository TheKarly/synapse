import { FiSearch, FiPlus, FiHash } from 'react-icons/fi';

/**
 * Левая панель: поиск, фильтр по тегам и список заметок.
 */
export default function Sidebar({
  notes,
  activeId,
  query,
  setQuery,
  tags,
  tagFilter,
  setTagFilter,
  onOpen,
  onNew,
}) {
  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-line bg-panel/40">
      {/* Поиск */}
      <div className="border-b border-line p-3">
        <div className="flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-2">
          <FiSearch className="h-4 w-4 shrink-0 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск заметок…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"
          />
        </div>

        {/* Теги */}
        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <TagChip active={!tagFilter} onClick={() => setTagFilter('')}>
              все
            </TagChip>
            {tags.map((t) => (
              <TagChip
                key={t}
                active={tagFilter === t}
                onClick={() => setTagFilter(tagFilter === t ? '' : t)}
              >
                {t}
              </TagChip>
            ))}
          </div>
        )}
      </div>

      {/* Список заметок */}
      <div className="flex-1 overflow-y-auto p-2">
        {notes.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-slate-500">
            Ничего не найдено
          </p>
        ) : (
          notes.map((n) => (
            <button
              key={n.id}
              onClick={() => onOpen(n.id)}
              className={`mb-1 block w-full rounded-lg px-3 py-2 text-left transition-colors ${
                activeId === n.id
                  ? 'bg-emerald-glow/10 ring-1 ring-emerald-glow/30'
                  : 'hover:bg-white/5'
              }`}
            >
              <div className="truncate text-sm font-medium text-slate-100">
                {n.title}
              </div>
              {n.snippet && (
                <div className="mt-0.5 truncate text-xs text-slate-500">
                  {n.snippet}
                </div>
              )}
              {n.tags.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {n.tags.slice(0, 3).map((t) => (
                    <span
                      key={t}
                      className="flex items-center gap-0.5 rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400"
                    >
                      <FiHash className="h-2.5 w-2.5" />
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </button>
          ))
        )}
      </div>

      <button
        onClick={onNew}
        className="m-2 flex items-center justify-center gap-2 rounded-lg border border-dashed border-line py-2 text-sm text-slate-400 transition-colors hover:border-emerald-glow/50 hover:text-emerald-glow"
      >
        <FiPlus className="h-4 w-4" /> Новая заметка
      </button>
    </aside>
  );
}

function TagChip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-2.5 py-0.5 text-xs transition-colors ${
        active
          ? 'bg-electric-blue/20 text-electric-blue'
          : 'bg-white/5 text-slate-400 hover:text-slate-200'
      }`}
    >
      {children}
    </button>
  );
}
