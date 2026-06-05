import { FiSearch, FiPlus, FiEdit3, FiShare2 } from 'react-icons/fi';

/**
 * Верхняя панель: логотип, статистика, переключатель Редактор/Граф,
 * кнопка поиска (командная палитра) и создание заметки.
 */
export default function TopBar({
  stats,
  view,
  setView,
  onOpenPalette,
  onNew,
  includeSimilar,
  setIncludeSimilar,
}) {
  return (
    <header className="flex items-center gap-4 border-b border-line bg-panel/80 px-4 py-3 backdrop-blur">
      {/* Логотип */}
      <div className="flex items-center gap-2 font-mono text-lg font-bold">
        <span className="text-xl">🧠</span>
        <span className="bg-gradient-to-r from-grape-500 via-electric-blue to-emerald-glow bg-clip-text text-transparent">
          Synapse
        </span>
      </div>

      {/* Статистика */}
      {stats && (
        <div className="hidden items-center gap-3 text-xs text-slate-400 md:flex">
          <Stat label="заметок" value={stats.notes} />
          <Stat label="связей" value={stats.links} />
          <Stat label="тегов" value={stats.tags} />
          {stats.orphans > 0 && <Stat label="без связей" value={stats.orphans} />}
        </div>
      )}

      <div className="flex-1" />

      {/* Поиск / палитра */}
      <button
        onClick={onOpenPalette}
        className="flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-1.5 text-sm text-slate-400 transition-colors hover:border-electric-blue/50 hover:text-slate-200"
      >
        <FiSearch className="h-4 w-4" />
        <span className="hidden sm:inline">Поиск</span>
        <kbd className="hidden rounded bg-white/10 px-1.5 text-xs sm:inline">⌘K</kbd>
      </button>

      {/* Переключатель вида */}
      <div className="flex rounded-lg border border-line bg-card p-0.5">
        <ViewBtn active={view === 'editor'} onClick={() => setView('editor')} icon={FiEdit3}>
          Редактор
        </ViewBtn>
        <ViewBtn active={view === 'graph'} onClick={() => setView('graph')} icon={FiShare2}>
          Граф
        </ViewBtn>
      </div>

      {/* Переключатель «умных» рёбер — только в графе */}
      {view === 'graph' && (
        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
          <input
            type="checkbox"
            checked={includeSimilar}
            onChange={(e) => setIncludeSimilar(e.target.checked)}
            className="accent-emerald-glow"
          />
          похожие
        </label>
      )}

      <button
        onClick={onNew}
        className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-grape-500 to-electric-blue px-3 py-1.5 text-sm font-medium text-white transition-transform hover:scale-105"
      >
        <FiPlus className="h-4 w-4" />
        <span className="hidden sm:inline">Заметка</span>
      </button>
    </header>
  );
}

function Stat({ label, value }) {
  return (
    <span className="flex items-center gap-1">
      <span className="font-semibold text-slate-200">{value}</span>
      {label}
    </span>
  );
}

function ViewBtn({ active, onClick, icon: Icon, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium transition-colors ${
        active ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'
      }`}
    >
      <Icon className="h-4 w-4" />
      <span className="hidden sm:inline">{children}</span>
    </button>
  );
}
