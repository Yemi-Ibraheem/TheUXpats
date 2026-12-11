import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, ListTodo, RefreshCw, X } from 'lucide-react';

interface TodoItem {
  projectId: string;
  projectName: string;
  emoji?: string;
  priority: number;
  priorityLabel: string;
  action: string;
  detail?: string;
}

interface Brief {
  date: string;
  preparedAt: string;
  source: 'notion' | 'partial' | 'saved';
  focus: string;
  items: TodoItem[];
  completed: string[];
}

interface Props {
  password: string;
  canAutoOpen: boolean;
  projectIds: ReadonlySet<string>;
  onOpenProject: (id: string) => void;
}

const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', hourCycle: 'h23',
});
const briefDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long',
});
const time = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', hour: 'numeric', minute: '2-digit',
});
const seenKey = 'uxpats_mastermind_todo_seen';

function londonMorning() {
  const parts = Object.fromEntries(clock.formatToParts().map(({ type, value }) => [type, value]));
  return Number(parts.hour) < 6 ? null : `${parts.year}-${parts.month}-${parts.day}`;
}

async function todoRequest(password: string, body?: { date: string; projectId: string; done: boolean }) {
  const response = await fetch('/api/mastermind-todo', {
    method: body ? 'POST' : 'GET',
    headers: { 'x-admin-password': password, ...(body && { 'Content-Type': 'application/json' }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not load the daily brief.');
  return result as Brief;
}

export function DailyTodo({ password, canAutoOpen, projectIds, onOpenProject }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const attemptedDate = useRef<string | null>(null);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await todoRequest(password);
      setBrief(result);
      if (dialog.current?.open && result.date === londonMorning()) {
        try { localStorage.setItem(seenKey, result.date); } catch { /* The current tab still tracks the date. */ }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the daily brief.');
    } finally {
      setLoading(false);
    }
  }, [password]);

  const open = useCallback(() => {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    void load();
  }, [load]);

  useEffect(() => {
    if (!canAutoOpen) return;
    const check = () => {
      const today = londonMorning();
      if (!today || document.hidden || dialog.current?.open || attemptedDate.current === today) return;
      attemptedDate.current = today;
      try { if (localStorage.getItem(seenKey) === today) return; } catch { /* Keep working without storage. */ }
      open();
    };
    const initial = window.setTimeout(check, 0);
    const interval = window.setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
    };
  }, [canAutoOpen, open]);

  const close = () => dialog.current?.close();
  const toggle = async (projectId: string, done: boolean) => {
    if (!brief || pendingItem !== null) return;
    setPendingItem(projectId);
    setError('');
    try {
      setBrief(await todoRequest(password, { date: brief.date, projectId, done }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this task.');
    } finally {
      setPendingItem(null);
    }
  };

  const completed = new Set(brief?.completed);
  const source = brief?.source === 'notion'
    ? 'Mastermind and Notion'
    : brief?.source === 'partial' ? 'Mastermind and available Notion updates' : 'Saved Mastermind data';

  return (
    <>
      <button ref={opener} className="mm-btn mm-todo-trigger" type="button" aria-haspopup="dialog" onClick={open}>
        <ListTodo size={15} aria-hidden="true" /> To-do
        {brief && brief.items.length > completed.size && (
          <span className="mm-todo-count" aria-label={`${brief.items.length - completed.size} remaining`}>
            {brief.items.length - completed.size}
          </span>
        )}
      </button>
      <dialog
        ref={dialog}
        className="mm-todo"
        aria-labelledby="mm-todo-heading"
        onClose={() => opener.current?.focus()}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      >
        <div className="mm-todo-panel">
          <header className="mm-todo-head">
            <div>
              {brief && <p className="mm-todo-date">{briefDate.format(new Date(brief.date))}</p>}
              <h2 id="mm-todo-heading" className="mm-serif">Daily To-do</h2>
              {brief && (
                <p className="mm-todo-meta">
                  {completed.size} of {brief.items.length} done · Prepared at {time.format(new Date(brief.preparedAt))} · {source}
                </p>
              )}
            </div>
            <button className="mm-btn mm-btn-sm mm-todo-close" type="button" onClick={close} aria-label="Close To-do" autoFocus>
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <div className="mm-todo-body" aria-busy={loading}>
            {loading ? (
              <p role="status" className="mm-todo-meta"><RefreshCw size={14} className="mm-spin" /> Loading your brief…</p>
            ) : (
              <>
                {error && (
                  <div className="mm-todo-error" role="alert">
                    <span>{error}</span>
                    <button className="mm-btn mm-btn-sm" type="button" onClick={() => void load()}>Reload</button>
                  </div>
                )}
                {brief?.focus && (
                  <aside className="mm-todo-focus"><strong>From your journal</strong><p>{brief.focus}</p></aside>
                )}
                {brief && !brief.items.length && <p className="mm-todo-meta">Add a project to get next steps here.</p>}
                {brief && brief.items.length > 0 && (
                  <ul className="mm-todo-list">
                    {brief.items.map((item) => (
                      <li className="mm-todo-item" key={item.projectId} data-done={completed.has(item.projectId)}>
                        <input
                          type="checkbox"
                          checked={completed.has(item.projectId)}
                          disabled={pendingItem !== null}
                          aria-label={`Mark ${item.projectName} next step done`}
                          onChange={(event) => void toggle(item.projectId, event.target.checked)}
                        />
                        <div className="mm-todo-task">
                          <div className="mm-todo-task-label">
                            <strong>{item.emoji && <span aria-hidden="true">{item.emoji} </span>}{item.projectName}</strong>
                            <span className="mm-todo-priority" data-priority={item.priority}>{item.priorityLabel}</span>
                          </div>
                          <p className="mm-todo-action">{item.action}</p>
                          {item.detail && <p className="mm-todo-meta">{item.detail}</p>}
                        </div>
                        {projectIds.has(item.projectId) && (
                          <button
                            className="mm-btn mm-btn-sm mm-todo-project"
                            type="button"
                            aria-label={`Open ${item.projectName}`}
                            onClick={() => { close(); onOpenProject(item.projectId); }}
                          >
                            <ChevronRight size={17} aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
