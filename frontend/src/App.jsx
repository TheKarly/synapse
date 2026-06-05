import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from './api.js';
import TopBar from './components/TopBar.jsx';
import Sidebar from './components/Sidebar.jsx';
import Editor from './components/Editor.jsx';
import RightRail from './components/RightRail.jsx';
import GraphView from './components/GraphView.jsx';
import CommandPalette from './components/CommandPalette.jsx';

export default function App() {
  const [notes, setNotes] = useState([]);
  const [tags, setTags] = useState([]);
  const [stats, setStats] = useState(null);

  const [activeId, setActiveId] = useState(null);
  const [activeNote, setActiveNote] = useState(null);
  const [noteVersion, setNoteVersion] = useState(0); // для перезапроса связей

  const [view, setView] = useState('editor'); // 'editor' | 'graph'
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [includeSimilar, setIncludeSimilar] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [error, setError] = useState('');

  // --- Загрузка данных ---
  const refreshNotes = useCallback(async () => {
    try {
      const data = await api.listNotes({ q: query, tag: tagFilter });
      setNotes(data);
      return data;
    } catch (e) {
      setError(e.message);
      return [];
    }
  }, [query, tagFilter]);

  const refreshMeta = useCallback(async () => {
    try {
      const [t, s] = await Promise.all([api.tags(), api.stats()]);
      setTags(t);
      setStats(s);
    } catch {
      /* не критично */
    }
  }, []);

  useEffect(() => {
    refreshNotes();
  }, [refreshNotes]);

  useEffect(() => {
    refreshMeta();
  }, [refreshMeta, noteVersion]);

  // Открыть заметку по id
  const openNote = useCallback(async (id) => {
    try {
      const note = await api.getNote(id);
      setActiveNote(note);
      setActiveId(id);
      setView('editor');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  // Открыть первую заметку при старте
  useEffect(() => {
    if (!activeId && notes.length) openNote(notes[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, activeId]);

  // Создать заметку (опционально с заголовком) и открыть
  const createNote = useCallback(
    async (title = 'Новая заметка') => {
      try {
        const note = await api.createNote({ title, body: '', tags: [] });
        await refreshNotes();
        setActiveNote(note);
        setActiveId(note.id);
        setView('editor');
        setNoteVersion((v) => v + 1);
        return note;
      } catch (e) {
        setError(e.message);
      }
    },
    [refreshNotes]
  );

  // Открыть по заголовку (для вики-ссылок и графа); создать, если нет
  const openByTitle = useCallback(
    async (title) => {
      const norm = title.trim().toLowerCase();
      const existing = notes.find((n) => n.title.trim().toLowerCase() === norm);
      if (existing) return openNote(existing.id);
      return createNote(title.trim());
    },
    [notes, openNote, createNote]
  );

  // Автосохранение из редактора
  const handleSave = useCallback(
    async (patch) => {
      if (!activeId) return;
      try {
        const updated = await api.updateNote(activeId, patch);
        setActiveNote(updated);
        await refreshNotes();
        setNoteVersion((v) => v + 1);
      } catch (e) {
        setError(e.message);
      }
    },
    [activeId, refreshNotes]
  );

  const handleDelete = useCallback(async () => {
    if (!activeId) return;
    try {
      await api.deleteNote(activeId);
      setActiveNote(null);
      setActiveId(null);
      const rest = await refreshNotes();
      setNoteVersion((v) => v + 1);
      if (rest.length) openNote(rest[0].id);
    } catch (e) {
      setError(e.message);
    }
  }, [activeId, refreshNotes, openNote]);

  // Горячая клавиша командной палитры
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === 'Escape') setPaletteOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex h-screen flex-col bg-ink">
      <TopBar
        stats={stats}
        view={view}
        setView={setView}
        onOpenPalette={() => setPaletteOpen(true)}
        onNew={() => createNote()}
        includeSimilar={includeSimilar}
        setIncludeSimilar={setIncludeSimilar}
      />

      {error && (
        <div className="bg-red-500/15 px-4 py-1.5 text-center text-sm text-red-300">
          {error} ·{' '}
          <button className="underline" onClick={() => setError('')}>
            скрыть
          </button>
        </div>
      )}

      <div className="relative flex flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {view === 'graph' ? (
            <motion.div
              key="graph"
              className="flex-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <GraphView
                includeSimilar={includeSimilar}
                activeId={activeId}
                version={noteVersion}
                onOpen={openNote}
              />
            </motion.div>
          ) : (
            <motion.div
              key="editor"
              className="flex flex-1 overflow-hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <Sidebar
                notes={notes}
                activeId={activeId}
                query={query}
                setQuery={setQuery}
                tags={tags}
                tagFilter={tagFilter}
                setTagFilter={setTagFilter}
                onOpen={openNote}
                onNew={() => createNote()}
              />

              <main className="flex-1 overflow-y-auto">
                {activeNote ? (
                  <Editor
                    key={activeNote.id}
                    note={activeNote}
                    onSave={handleSave}
                    onDelete={handleDelete}
                    onOpenTitle={openByTitle}
                  />
                ) : (
                  <EmptyState onNew={() => createNote()} />
                )}
              </main>

              <RightRail
                noteId={activeId}
                version={noteVersion}
                onOpen={openNote}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <CommandPalette
        open={paletteOpen}
        notes={notes}
        onClose={() => setPaletteOpen(false)}
        onOpen={openNote}
        onNew={createNote}
      />
    </div>
  );
}

function EmptyState({ onNew }) {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center text-slate-500">
      <span className="text-5xl">🧠</span>
      <p className="mt-4">Нет открытой заметки</p>
      <button
        onClick={onNew}
        className="mt-4 rounded-lg bg-gradient-to-r from-grape-500 to-electric-blue px-4 py-2 font-medium text-white"
      >
        Создать заметку
      </button>
    </div>
  );
}
