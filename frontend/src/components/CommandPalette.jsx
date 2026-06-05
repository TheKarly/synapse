import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSearch, FiCornerDownLeft, FiPlus } from 'react-icons/fi';

/**
 * Командная палитра: мгновенный поиск по заметкам, переход и быстрое
 * создание. Управление клавиатурой: ↑/↓ — выбор, Enter — открыть, Esc — закрыть.
 */
export default function CommandPalette({ open, notes, onClose, onOpen, onNew }) {
  const [q, setQ] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQ('');
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return notes.slice(0, 8);
    return notes
      .filter((n) => n.title.toLowerCase().includes(term))
      .slice(0, 8);
  }, [q, notes]);

  // Пункт «создать» показываем, если есть запрос и нет точного совпадения
  const canCreate =
    q.trim() && !notes.some((n) => n.title.toLowerCase() === q.trim().toLowerCase());
  const total = filtered.length + (canCreate ? 1 : 0);

  const choose = (i) => {
    if (canCreate && i === filtered.length) {
      onNew(q.trim());
    } else if (filtered[i]) {
      onOpen(filtered[i].id);
    }
    onClose();
  };

  const onKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIndex((i) => (i + 1) % Math.max(total, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIndex((i) => (i - 1 + Math.max(total, 1)) % Math.max(total, 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(index);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="mt-[12vh] w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-card shadow-2xl"
            initial={{ scale: 0.96, y: -10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: -10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <FiSearch className="h-5 w-5 text-slate-500" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setIndex(0);
                }}
                onKeyDown={onKey}
                placeholder="Найти или создать заметку…"
                className="w-full bg-transparent text-base outline-none placeholder:text-slate-500"
              />
              <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-slate-400">esc</kbd>
            </div>

            <ul className="max-h-80 overflow-y-auto p-2">
              {filtered.map((n, i) => (
                <li key={n.id}>
                  <button
                    onMouseEnter={() => setIndex(i)}
                    onClick={() => choose(i)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left ${
                      index === i ? 'bg-emerald-glow/10' : ''
                    }`}
                  >
                    <span className="truncate text-sm text-slate-200">{n.title}</span>
                    {index === i && (
                      <FiCornerDownLeft className="h-4 w-4 shrink-0 text-emerald-glow" />
                    )}
                  </button>
                </li>
              ))}

              {canCreate && (
                <li>
                  <button
                    onMouseEnter={() => setIndex(filtered.length)}
                    onClick={() => choose(filtered.length)}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left ${
                      index === filtered.length ? 'bg-emerald-glow/10' : ''
                    }`}
                  >
                    <FiPlus className="h-4 w-4 text-emerald-glow" />
                    <span className="text-sm text-slate-200">
                      Создать «<span className="text-emerald-glow">{q.trim()}</span>»
                    </span>
                  </button>
                </li>
              )}

              {total === 0 && (
                <li className="px-3 py-6 text-center text-sm text-slate-500">
                  Ничего не найдено
                </li>
              )}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
