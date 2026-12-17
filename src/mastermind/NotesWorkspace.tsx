import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightCircle,
  Calendar,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileText,
  Pencil,
  Pin,
  Plus,
  Save,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import {
  getTodayKey,
  type DailyNoteCard,
  type DailyTodoItem,
  type NoteTag,
  type NotesWorkspaceData,
} from './types';

interface NotesWorkspaceProps {
  workspace: NotesWorkspaceData;
  onChangeWorkspace: (
    next: NotesWorkspaceData,
    xpDelta?: number,
    toastMessage?: string
  ) => void;
}

const NOTE_TAGS: { id: NoteTag; label: string; color: string; bg: string; border: string }[] = [
  {
    id: 'general',
    label: 'General',
    color: '#f2c96b',
    bg: 'rgba(217, 164, 65, 0.14)',
    border: 'rgba(217, 164, 65, 0.36)',
  },
  {
    id: 'idea',
    label: 'Idea',
    color: '#8cc0ff',
    bg: 'rgba(88, 158, 255, 0.14)',
    border: 'rgba(88, 158, 255, 0.36)',
  },
  {
    id: 'reflection',
    label: 'Reflection',
    color: '#b7a6eb',
    bg: 'rgba(150, 129, 204, 0.14)',
    border: 'rgba(150, 129, 204, 0.38)',
  },
  {
    id: 'meeting',
    label: 'Meeting',
    color: '#6fd395',
    bg: 'rgba(72, 168, 111, 0.14)',
    border: 'rgba(72, 168, 111, 0.38)',
  },
  {
    id: 'personal',
    label: 'Personal',
    color: '#f0938c',
    bg: 'rgba(232, 121, 113, 0.14)',
    border: 'rgba(232, 121, 113, 0.36)',
  },
];

const PRIORITY_META: Record<
  DailyTodoItem['priority'],
  { label: string; color: string; bg: string; border: string }
> = {
  high: {
    label: 'High',
    color: '#ffa588',
    bg: 'rgba(235, 108, 76, 0.16)',
    border: 'rgba(235, 108, 76, 0.42)',
  },
  normal: {
    label: 'Normal',
    color: '#d6cab4',
    bg: 'rgba(255, 245, 225, 0.06)',
    border: 'rgba(255, 245, 225, 0.14)',
  },
  low: {
    label: 'Low',
    color: '#8f8575',
    bg: 'rgba(166, 155, 136, 0.08)',
    border: 'rgba(166, 155, 136, 0.2)',
  },
};

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

function formatReadableDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function NotesWorkspace({ workspace, onChangeWorkspace }: NotesWorkspaceProps) {
  const todayKey = getTodayKey();
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [searchQuery, setSearchQuery] = useState('');

  // Daily scratchpad state with debounced auto-save
  const savedScratchpad = workspace.dailyScratchpads?.[selectedDate] || '';
  const [scratchpadDraft, setScratchpadDraft] = useState(savedScratchpad);
  const [scratchpadDirty, setScratchpadDirty] = useState(false);
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;

  // Note card composer & editor state
  const [composerOpen, setComposerOpen] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteTag, setNewNoteTag] = useState<NoteTag>('general');
  const [newNotePinned, setNewNotePinned] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteTitle, setEditNoteTitle] = useState('');
  const [editNoteContent, setEditNoteContent] = useState('');
  const [editNoteTag, setEditNoteTag] = useState<NoteTag>('general');

  // Daily To-Do state
  const [newTodoText, setNewTodoText] = useState('');
  const [newTodoPriority, setNewTodoPriority] = useState<DailyTodoItem['priority']>('normal');
  const [todoFilter, setTodoFilter] = useState<'all' | 'open' | 'done'>('all');
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [editingTodoText, setEditingTodoText] = useState('');

  useEffect(() => {
    setScratchpadDraft(workspace.dailyScratchpads?.[selectedDate] || '');
    setScratchpadDirty(false);
  }, [selectedDate, workspace.dailyScratchpads]);

  // Debounced auto-save for daily scratchpad
  useEffect(() => {
    if (!scratchpadDirty) return;
    const timer = window.setTimeout(() => {
      const current = workspaceRef.current;
      const nextScratchpads = { ...(current.dailyScratchpads || {}) };
      if (scratchpadDraft.trim()) {
        nextScratchpads[selectedDate] = scratchpadDraft;
      } else {
        delete nextScratchpads[selectedDate];
      }
      onChangeWorkspace({ ...current, dailyScratchpads: nextScratchpads });
      setScratchpadDirty(false);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [scratchpadDraft, scratchpadDirty, selectedDate, onChangeWorkspace]);

  const flushScratchpadForDate = (dateToSave: string, textToSave: string) => {
    const current = workspaceRef.current;
    const prevSaved = current.dailyScratchpads?.[dateToSave] || '';
    if (textToSave === prevSaved) return;
    const nextScratchpads = { ...(current.dailyScratchpads || {}) };
    if (textToSave.trim()) {
      nextScratchpads[dateToSave] = textToSave;
    } else {
      delete nextScratchpads[dateToSave];
    }
    onChangeWorkspace({ ...current, dailyScratchpads: nextScratchpads });
  };

  const changeSelectedDate = (nextDate: string) => {
    if (!nextDate || nextDate === selectedDate) return;
    if (scratchpadDirty) {
      flushScratchpadForDate(selectedDate, scratchpadDraft);
      setScratchpadDirty(false);
    }
    setSelectedDate(nextDate);
  };

  const flushScratchpadNow = () => {
    const nextScratchpads = { ...(workspace.dailyScratchpads || {}) };
    if (scratchpadDraft.trim()) {
      nextScratchpads[selectedDate] = scratchpadDraft;
    } else {
      delete nextScratchpads[selectedDate];
    }
    onChangeWorkspace(
      { ...workspace, dailyScratchpads: nextScratchpads },
      scratchpadDraft.trim() ? 10 : 0,
      'Daily notes saved.'
    );
    setScratchpadDirty(false);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Notes for selected date + pinned notes + search mode
  const dayNotes = useMemo(() => {
    const allNotes = workspace.notes || [];
    if (normalizedQuery) {
      return allNotes
        .filter(
          (n) =>
            n.title.toLowerCase().includes(normalizedQuery) ||
            n.content.toLowerCase().includes(normalizedQuery) ||
            n.tag.toLowerCase().includes(normalizedQuery)
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return allNotes
      .filter((n) => n.date === selectedDate)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt.localeCompare(a.updatedAt));
  }, [workspace.notes, selectedDate, normalizedQuery]);

  const pinnedOtherDays = useMemo(() => {
    if (normalizedQuery) return [];
    return (workspace.notes || [])
      .filter((n) => n.pinned && n.date !== selectedDate)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [workspace.notes, selectedDate, normalizedQuery]);

  // Todos for selected date (or search across all dates)
  const dayTodos = useMemo(() => {
    const allTodos = workspace.todos || [];
    const base = normalizedQuery
      ? allTodos.filter((t) => t.text.toLowerCase().includes(normalizedQuery))
      : allTodos.filter((t) => t.date === selectedDate);

    const priorityRank = { high: 0, normal: 1, low: 2 };
    return [...base].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (priorityRank[a.priority] !== priorityRank[b.priority]) {
        return priorityRank[a.priority] - priorityRank[b.priority];
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [workspace.todos, selectedDate, normalizedQuery]);

  const filteredTodos = useMemo(() => {
    if (todoFilter === 'open') return dayTodos.filter((t) => !t.done);
    if (todoFilter === 'done') return dayTodos.filter((t) => t.done);
    return dayTodos;
  }, [dayTodos, todoFilter]);

  const completedTodoCount = dayTodos.filter((t) => t.done).length;
  const todoPercent = dayTodos.length ? Math.round((completedTodoCount / dayTodos.length) * 100) : 0;

  // Unfinished tasks from previous days that can be carried over to selectedDate
  const carryoverCandidates = useMemo(() => {
    if (normalizedQuery) return [];
    return (workspace.todos || []).filter((t) => !t.done && t.date < selectedDate);
  }, [workspace.todos, selectedDate, normalizedQuery]);

  // Recent active dates index
  const activeDates = useMemo(() => {
    const map = new Map<string, { notes: number; todos: number; hasScratchpad: boolean }>();
    const touch = (date: string) => {
      if (!map.has(date)) map.set(date, { notes: 0, todos: 0, hasScratchpad: false });
      return map.get(date)!;
    };
    for (const [date, text] of Object.entries(workspace.dailyScratchpads || {})) {
      if (text.trim()) touch(date).hasScratchpad = true;
    }
    for (const note of workspace.notes || []) {
      touch(note.date).notes += 1;
    }
    for (const todo of workspace.todos || []) {
      touch(todo.date).todos += 1;
    }
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 12);
  }, [workspace]);

  // --- Note Card Handlers ---
  const handleAddNoteCard = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newNoteTitle.trim();
    const content = newNoteContent.trim();
    if (!title && !content) return;

    const nowIso = new Date().toISOString();
    const created: DailyNoteCard = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      title: title || 'Quick Note',
      content,
      tag: newNoteTag,
      pinned: newNotePinned,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onChangeWorkspace(
      { ...workspace, notes: [created, ...(workspace.notes || [])] },
      15,
      `Added note "${created.title}" (+15 XP).`
    );
    setNewNoteTitle('');
    setNewNoteContent('');
    setNewNoteTag('general');
    setNewNotePinned(false);
    setComposerOpen(false);
  };

  const startEditNote = (note: DailyNoteCard) => {
    setEditingNoteId(note.id);
    setEditNoteTitle(note.title);
    setEditNoteContent(note.content);
    setEditNoteTag(note.tag);
  };

  const saveEditNote = (noteId: string) => {
    const nowIso = new Date().toISOString();
    const nextNotes = (workspace.notes || []).map((n) =>
      n.id === noteId
        ? {
            ...n,
            title: editNoteTitle.trim() || 'Untitled Note',
            content: editNoteContent.trim(),
            tag: editNoteTag,
            updatedAt: nowIso,
          }
        : n
    );
    onChangeWorkspace({ ...workspace, notes: nextNotes }, 0, 'Note updated.');
    setEditingNoteId(null);
  };

  const togglePinNote = (noteId: string) => {
    const nextNotes = (workspace.notes || []).map((n) =>
      n.id === noteId ? { ...n, pinned: !n.pinned, updatedAt: new Date().toISOString() } : n
    );
    onChangeWorkspace({ ...workspace, notes: nextNotes });
  };

  const deleteNote = (noteId: string) => {
    const nextNotes = (workspace.notes || []).filter((n) => n.id !== noteId);
    onChangeWorkspace({ ...workspace, notes: nextNotes }, 0, 'Note removed.');
    if (editingNoteId === noteId) setEditingNoteId(null);
  };

  // --- To-Do Handlers ---
  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTodoText.trim();
    if (!text) return;

    const created: DailyTodoItem = {
      id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      text,
      done: false,
      priority: newTodoPriority,
      createdAt: new Date().toISOString(),
    };

    onChangeWorkspace({
      ...workspace,
      todos: [created, ...(workspace.todos || [])],
    });
    setNewTodoText('');
  };

  const toggleTodo = (todoId: string) => {
    let becameDone = false;
    const nowIso = new Date().toISOString();
    const nextTodos = (workspace.todos || []).map((t) => {
      if (t.id !== todoId) return t;
      becameDone = !t.done;
      return {
        ...t,
        done: becameDone,
        completedAt: becameDone ? nowIso : undefined,
      };
    });
    onChangeWorkspace(
      { ...workspace, todos: nextTodos },
      becameDone ? 15 : 0,
      becameDone ? '+15 XP — to-do completed!' : undefined
    );
  };

  const cycleTodoPriority = (todoId: string) => {
    const order: DailyTodoItem['priority'][] = ['high', 'normal', 'low'];
    const nextTodos = (workspace.todos || []).map((t) => {
      if (t.id !== todoId) return t;
      const nextPriority = order[(order.indexOf(t.priority) + 1) % order.length];
      return { ...t, priority: nextPriority };
    });
    onChangeWorkspace({ ...workspace, todos: nextTodos });
  };

  const saveTodoEdit = (todoId: string) => {
    const trimmed = editingTodoText.trim();
    if (!trimmed) {
      setEditingTodoId(null);
      return;
    }
    const nextTodos = (workspace.todos || []).map((t) =>
      t.id === todoId ? { ...t, text: trimmed } : t
    );
    onChangeWorkspace({ ...workspace, todos: nextTodos });
    setEditingTodoId(null);
  };

  const deleteTodo = (todoId: string) => {
    onChangeWorkspace({
      ...workspace,
      todos: (workspace.todos || []).filter((t) => t.id !== todoId),
    });
  };

  const clearCompletedTodos = () => {
    const nextTodos = (workspace.todos || []).filter(
      (t) => !(t.date === selectedDate && t.done)
    );
    onChangeWorkspace({ ...workspace, todos: nextTodos }, 0, 'Cleared completed tasks.');
  };

  const carryOverUnfinished = () => {
    if (carryoverCandidates.length === 0) return;
    const candidateIds = new Set(carryoverCandidates.map((t) => t.id));
    const nextTodos = (workspace.todos || []).map((t) =>
      candidateIds.has(t.id) ? { ...t, date: selectedDate } : t
    );
    onChangeWorkspace(
      { ...workspace, todos: nextTodos },
      0,
      `Carried over ${carryoverCandidates.length} unfinished task${
        carryoverCandidates.length === 1 ? '' : 's'
      } to ${selectedDate}.`
    );
  };

  const renderNoteCard = (note: DailyNoteCard, showDateBadge = false) => {
    const tagMeta = NOTE_TAGS.find((t) => t.id === note.tag) || NOTE_TAGS[0];
    const isEditing = editingNoteId === note.id;

    return (
      <article key={note.id} className={`mm-note-card ${note.pinned ? 'is-pinned' : ''}`}>
        {isEditing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <input
              className="mm-input"
              style={{ width: '100%' }}
              value={editNoteTitle}
              onChange={(e) => setEditNoteTitle(e.target.value)}
              placeholder="Note title..."
            />
            <textarea
              className="mm-textarea"
              style={{ width: '100%', minHeight: '95px', resize: 'vertical' }}
              value={editNoteContent}
              onChange={(e) => setEditNoteContent(e.target.value)}
              placeholder="Write your note..."
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {NOTE_TAGS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`mm-btn mm-btn-sm ${editNoteTag === t.id ? 'mm-btn-gold' : ''}`}
                    onClick={() => setEditNoteTag(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button
                  type="button"
                  className="mm-btn mm-btn-gold mm-btn-sm"
                  onClick={() => saveEditNote(note.id)}
                >
                  <Check size={12} /> Save
                </button>
                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  onClick={() => setEditingNoteId(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="mm-note-card-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <span
                  className="mm-note-tag"
                  style={{
                    color: tagMeta.color,
                    background: tagMeta.bg,
                    borderColor: tagMeta.border,
                  }}
                >
                  {tagMeta.label}
                </span>
                {showDateBadge && (
                  <button
                    type="button"
                    className="mm-note-date-chip mm-mono"
                    onClick={() => {
                      changeSelectedDate(note.date);
                      setSearchQuery('');
                    }}
                    title="Jump to this day"
                  >
                    {note.date}
                  </button>
                )}
                <h4 className="mm-note-card-title">{note.title}</h4>
              </div>
              <div className="mm-note-card-actions">
                <button
                  type="button"
                  className={`mm-icon-btn ${note.pinned ? 'is-active' : ''}`}
                  title={note.pinned ? 'Unpin note' : 'Pin note across all days'}
                  onClick={() => togglePinNote(note.id)}
                >
                  <Pin size={13} />
                </button>
                <button
                  type="button"
                  className="mm-icon-btn"
                  title="Edit note"
                  onClick={() => startEditNote(note)}
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  className="mm-icon-btn is-danger"
                  title="Delete note"
                  onClick={() => deleteNote(note.id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
            {note.content && <p className="mm-note-card-body">{note.content}</p>}
          </>
        )}
      </article>
    );
  };

  return (
    <div className="mm-notes-wrap">
      {/* Top Date & Search Command Bar */}
      <section className="mm-panel mm-notes-header">
        <div className="mm-notes-date-row">
          <div>
            <div className="mm-eyebrow">
              <StickyNote size={13} /> Daily Notes &amp; To-Do Deck
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', marginTop: '0.2rem' }}>
              <h2 className="mm-serif" style={{ fontSize: '1.3rem', margin: 0 }}>
                {formatReadableDate(selectedDate)}
              </h2>
              {selectedDate === todayKey && (
                <span className="mm-pill-gold mm-mono">TODAY</span>
              )}
            </div>
          </div>

          <div className="mm-notes-date-controls">
            <button
              type="button"
              className="mm-btn mm-btn-sm"
              onClick={() => changeSelectedDate(shiftDateKey(selectedDate, -1))}
              aria-label="Previous day"
              title="Previous day"
            >
              <ChevronLeft size={15} />
            </button>
            <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
              <Calendar
                size={13}
                color="var(--mm-gold)"
                style={{ position: 'absolute', left: '0.6rem', pointerEvents: 'none' }}
              />
              <input
                type="date"
                className="mm-input mm-mono"
                style={{ paddingLeft: '1.9rem', colorScheme: 'dark' }}
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) changeSelectedDate(e.target.value);
                }}
              />
            </div>
            <button
              type="button"
              className="mm-btn mm-btn-sm"
              onClick={() => changeSelectedDate(shiftDateKey(selectedDate, 1))}
              aria-label="Next day"
              title="Next day"
            >
              <ChevronRight size={15} />
            </button>
            {selectedDate !== todayKey && (
              <button
                type="button"
                className="mm-btn mm-btn-sm mm-btn-gold"
                onClick={() => changeSelectedDate(todayKey)}
              >
                Jump to Today
              </button>
            )}
          </div>
        </div>

        <div className="mm-notes-search-row">
          <div className="mm-search-input-wrap">
            <Search size={14} color="var(--mm-muted)" />
            <input
              className="mm-input"
              style={{ border: 'none', background: 'transparent', padding: '0.35rem 0', width: '100%' }}
              placeholder="Search notes & to-dos across all days..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="mm-icon-btn"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="mm-btn mm-btn-gold"
            onClick={() => setComposerOpen((v) => !v)}
          >
            <Plus size={14} /> Add Note Card
          </button>
        </div>
      </section>

      {/* Main 2-Column Workspace: Daily Notes (Left) + To-Do List (Right) */}
      <div className="mm-notes-grid">
        {/* LEFT COLUMN: Daily Scratchpad + Structured Note Cards */}
        <div className="mm-notes-col">
          {/* Daily Scratchpad */}
          {!normalizedQuery && (
            <section className="mm-panel mm-scratchpad-panel">
              <div className="mm-panel-head">
                <span className="mm-eyebrow">
                  <FileText size={13} /> Daily Scratchpad · {selectedDate}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.73rem', color: scratchpadDirty ? 'var(--mm-gold-bright)' : 'var(--mm-dim)' }}>
                    {scratchpadDirty ? 'Unsaved changes...' : 'Auto-saved'}
                  </span>
                  {scratchpadDirty && (
                    <button
                      type="button"
                      className="mm-btn mm-btn-sm mm-btn-gold"
                      onClick={flushScratchpadNow}
                    >
                      <Save size={12} /> Save
                    </button>
                  )}
                </div>
              </div>
              <textarea
                className="mm-textarea mm-scratchpad-area"
                placeholder="Dump thoughts for the day, meeting takeaways, decisions, reminders, or ideas..."
                value={scratchpadDraft}
                onChange={(e) => {
                  setScratchpadDraft(e.target.value);
                  setScratchpadDirty(true);
                }}
                onBlur={() => {
                  if (scratchpadDirty) {
                    flushScratchpadForDate(selectedDate, scratchpadDraft);
                    setScratchpadDirty(false);
                  }
                }}
              />
            </section>
          )}

          {/* New Note Card Composer */}
          {composerOpen && (
            <form className="mm-panel mm-note-composer" onSubmit={handleAddNoteCard}>
              <div className="mm-panel-head">
                <span className="mm-eyebrow">
                  <Sparkles size={13} /> New Note Card ({selectedDate})
                </span>
                <button
                  type="button"
                  className="mm-icon-btn"
                  onClick={() => setComposerOpen(false)}
                  aria-label="Close composer"
                >
                  <X size={14} />
                </button>
              </div>
              <input
                className="mm-input"
                style={{ width: '100%', marginBottom: '0.55rem' }}
                placeholder="Note title (e.g. Call with Alex, Marketing Hook Idea)..."
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                autoFocus
              />
              <textarea
                className="mm-textarea"
                style={{ width: '100%', minHeight: '96px', resize: 'vertical', marginBottom: '0.65rem' }}
                placeholder="Write details, bullet points, or links..."
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  {NOTE_TAGS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`mm-btn mm-btn-sm ${newNoteTag === t.id ? 'mm-btn-gold' : ''}`}
                      onClick={() => setNewNoteTag(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`mm-btn mm-btn-sm ${newNotePinned ? 'mm-btn-emerald' : ''}`}
                    onClick={() => setNewNotePinned((p) => !p)}
                  >
                    <Pin size={12} /> {newNotePinned ? 'Pinned' : 'Pin'}
                  </button>
                </div>
                <button
                  type="submit"
                  className="mm-btn mm-btn-gold mm-btn-sm"
                  disabled={!newNoteTitle.trim() && !newNoteContent.trim()}
                >
                  <Save size={12} /> Save Note
                </button>
              </div>
            </form>
          )}

          {/* Day's Note Cards */}
          <section className="mm-panel">
            <div className="mm-panel-head">
              <span className="mm-eyebrow">
                <StickyNote size={13} />{' '}
                {normalizedQuery
                  ? `Matching Notes (${dayNotes.length})`
                  : `Notes for ${selectedDate === todayKey ? 'Today' : selectedDate} (${dayNotes.length})`}
              </span>
              {!composerOpen && (
                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  onClick={() => setComposerOpen(true)}
                >
                  <Plus size={12} /> New Note
                </button>
              )}
            </div>

            {dayNotes.length === 0 ? (
              <div className="mm-notes-empty">
                {normalizedQuery
                  ? 'No note cards match your search.'
                  : 'No separate note cards for this day yet. Click "New Note" to capture structured ideas, meetings, or reflections.'}
              </div>
            ) : (
              <div className="mm-note-cards-list">
                {dayNotes.map((note) => renderNoteCard(note, Boolean(normalizedQuery)))}
              </div>
            )}
          </section>

          {/* Pinned Notes from other days */}
          {pinnedOtherDays.length > 0 && (
            <section className="mm-panel">
              <div className="mm-panel-head">
                <span className="mm-eyebrow">
                  <Pin size={13} /> Pinned Notes ({pinnedOtherDays.length})
                </span>
              </div>
              <div className="mm-note-cards-list">
                {pinnedOtherDays.map((note) => renderNoteCard(note, true))}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN: Daily To-Do List + Recent Days */}
        <div className="mm-notes-col">
          <section className="mm-panel mm-daily-todo-panel">
            <div className="mm-panel-head">
              <span className="mm-eyebrow">
                <CheckSquare size={13} />{' '}
                {normalizedQuery ? 'Matching To-Dos' : 'Daily To-Do List'}
              </span>
              <span className="mm-mono" style={{ fontSize: '0.76rem', color: 'var(--mm-gold-bright)' }}>
                {completedTodoCount}/{dayTodos.length} done ({todoPercent}%)
              </span>
            </div>

            {/* Thin progress bar */}
            <div className="mm-goal-progress-track" style={{ height: '7px', marginBottom: '0.85rem' }}>
              <div
                className="mm-goal-progress-fill"
                style={{
                  width: `${todoPercent}%`,
                  background:
                    todoPercent === 100
                      ? 'var(--mm-emerald-glow)'
                      : 'linear-gradient(90deg, #d9a441, #f2c96b)',
                }}
              />
            </div>

            {/* Carry-over banner for unfinished earlier tasks */}
            {carryoverCandidates.length > 0 && (
              <div className="mm-carryover-banner">
                <span>
                  {carryoverCandidates.length} unfinished task
                  {carryoverCandidates.length === 1 ? '' : 's'} from earlier days
                </span>
                <button
                  type="button"
                  className="mm-btn mm-btn-sm mm-btn-gold"
                  onClick={carryOverUnfinished}
                >
                  <ArrowRightCircle size={13} /> Move Here
                </button>
              </div>
            )}

            {/* Quick Add To-Do Form */}
            {!normalizedQuery && (
              <form className="mm-daily-todo-form" onSubmit={handleAddTodo}>
                <input
                  className="mm-input"
                  style={{ flex: 1, minWidth: 0 }}
                  placeholder="Add a to-do for this day..."
                  value={newTodoText}
                  onChange={(e) => setNewTodoText(e.target.value)}
                />
                <select
                  className="mm-select"
                  value={newTodoPriority}
                  onChange={(e) =>
                    setNewTodoPriority(e.target.value as DailyTodoItem['priority'])
                  }
                  aria-label="Task priority"
                >
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </select>
                <button
                  type="submit"
                  className="mm-btn mm-btn-gold mm-btn-sm"
                  disabled={!newTodoText.trim()}
                >
                  <Plus size={14} /> Add
                </button>
              </form>
            )}

            {/* Filter Strip */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                marginBottom: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: '0.35rem' }}>
                {(['all', 'open', 'done'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`mm-btn mm-btn-sm ${todoFilter === f ? 'mm-btn-gold' : ''}`}
                    onClick={() => setTodoFilter(f)}
                  >
                    {f === 'all' ? 'All' : f === 'open' ? 'Open' : 'Done'}
                  </button>
                ))}
              </div>
              {completedTodoCount > 0 && !normalizedQuery && (
                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  onClick={clearCompletedTodos}
                >
                  Clear done
                </button>
              )}
            </div>

            {/* To-Do Items List */}
            {filteredTodos.length === 0 ? (
              <div className="mm-notes-empty">
                {dayTodos.length === 0
                  ? 'No to-dos for this day yet. Add your first task above.'
                  : 'No tasks match this filter.'}
              </div>
            ) : (
              <ul className="mm-daily-todo-list">
                {filteredTodos.map((item) => {
                  const pMeta = PRIORITY_META[item.priority];
                  const isEditing = editingTodoId === item.id;
                  return (
                    <li
                      key={item.id}
                      className={`mm-daily-todo-row ${item.done ? 'is-done' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => toggleTodo(item.id)}
                        style={{
                          width: '1.05rem',
                          height: '1.05rem',
                          accentColor: 'var(--mm-gold)',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      />

                      {isEditing ? (
                        <form
                          style={{ flex: 1, display: 'flex', gap: '0.35rem' }}
                          onSubmit={(e) => {
                            e.preventDefault();
                            saveTodoEdit(item.id);
                          }}
                        >
                          <input
                            className="mm-input"
                            style={{ flex: 1, padding: '0.28rem 0.5rem', fontSize: '0.84rem' }}
                            value={editingTodoText}
                            onChange={(e) => setEditingTodoText(e.target.value)}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') setEditingTodoId(null);
                            }}
                          />
                          <button type="submit" className="mm-btn mm-btn-sm mm-btn-gold">
                            <Check size={12} />
                          </button>
                        </form>
                      ) : (
                        <div className="mm-daily-todo-text-wrap">
                          <span
                            className="mm-daily-todo-text"
                            onDoubleClick={() => {
                              setEditingTodoId(item.id);
                              setEditingTodoText(item.text);
                            }}
                          >
                            {item.text}
                          </span>
                          {normalizedQuery && (
                            <span className="mm-mono" style={{ fontSize: '0.68rem', color: 'var(--mm-dim)' }}>
                              {item.date}
                            </span>
                          )}
                        </div>
                      )}

                      {!isEditing && (
                        <div className="mm-daily-todo-actions">
                          <button
                            type="button"
                            className="mm-priority-chip"
                            title="Click to cycle priority"
                            style={{
                              color: pMeta.color,
                              background: pMeta.bg,
                              borderColor: pMeta.border,
                            }}
                            onClick={() => cycleTodoPriority(item.id)}
                          >
                            {pMeta.label}
                          </button>
                          <button
                            type="button"
                            className="mm-icon-btn"
                            title="Edit task"
                            onClick={() => {
                              setEditingTodoId(item.id);
                              setEditingTodoText(item.text);
                            }}
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            className="mm-icon-btn is-danger"
                            title="Delete task"
                            onClick={() => deleteTodo(item.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Recent Active Days Quick Switcher */}
          {activeDates.length > 0 && (
            <section className="mm-panel">
              <div className="mm-panel-head">
                <span className="mm-eyebrow">
                  <Calendar size={13} /> Recent Days Log
                </span>
              </div>
              <div className="mm-recent-days-grid">
                {activeDates.map(([date, info]) => (
                  <button
                    key={date}
                    type="button"
                    className={`mm-recent-day-pill ${selectedDate === date ? 'is-selected' : ''}`}
                    onClick={() => {
                      changeSelectedDate(date);
                      setSearchQuery('');
                    }}
                  >
                    <span className="mm-mono" style={{ fontWeight: 600 }}>
                      {date === todayKey ? `${date} (Today)` : date}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--mm-muted)' }}>
                      {info.notes + (info.hasScratchpad ? 1 : 0)} note
                      {info.notes + (info.hasScratchpad ? 1 : 0) === 1 ? '' : 's'} · {info.todos}{' '}
                      to-do{info.todos === 1 ? '' : 's'}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
