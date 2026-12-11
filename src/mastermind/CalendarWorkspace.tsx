import { useEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent, FormEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ExternalLink, GripVertical, Plus, RefreshCw, X } from 'lucide-react';
import {
  addCalendarEvent, CalendarApiError, daySlots, eventLink, eventRange, listCalendarEvents,
  loadCalendarIdentity, londonDate, overlaps, requestCalendarAccess, shiftDate, SLOT_MINUTES, timeLabel,
} from './googleCalendar';
import type { CalendarEvent } from './googleCalendar';
import type { MastermindProject, QuestKPI } from './types';
import './CalendarWorkspace.css';

interface Task {
  key: string;
  projectId: string;
  projectName: string;
  label: string;
  track: 'Development' | 'Marketing';
}

interface Draft {
  id: string;
  start: number;
  duration: number;
  title: string;
  task?: Task;
}

const dragType = 'application/x-mastermind-kpi';
const clientId = import.meta.env.VITE_GOOGLE_CALENDAR_CLIENT_ID?.trim();
const dateLabel = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
});
const statuses = { active: 0, monitoring: 1, ready: 2, blocked: 3, bin: 4 };

function isPending(kpi: QuestKPI) {
  return kpi.kind === 'step' ? !kpi.done : (kpi.current ?? 0) < (kpi.target ?? 1);
}

function eventTitle(event: CalendarEvent) {
  return event.summary || 'Busy';
}

function EventChip({ event, allDay = false }: { event: CalendarEvent; allDay?: boolean }) {
  const href = eventLink(event.htmlLink);
  const { start, end } = eventRange(event);
  const label = allDay ? eventTitle(event) : `${eventTitle(event)} (${timeLabel(start)}–${timeLabel(end)})`;
  const text = <>{!allDay && <span>{timeLabel(start)}–{timeLabel(end)}</span>} {eventTitle(event)}</>;
  const className = `mm-cal-event${event.extendedProperties?.private?.mastermindKpi ? ' mm-cal-event-task' : ''}`;
  return href
    ? <a className={className} href={href} target="_blank" rel="noreferrer" title={label}>{text}</a>
    : <span className={className} title={label}>{text}</span>;
}

export function CalendarWorkspace({ projects, active }: { projects: MastermindProject[]; active: boolean }) {
  const [date, setDate] = useState(londonDate);
  const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [dragSlot, setDragSlot] = useState<number | null>(null);
  const [filter, setFilter] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [identity, setIdentity] = useState<Awaited<ReturnType<typeof loadCalendarIdentity>> | null>(null);
  const [connection, setConnection] = useState<{ token: string; expiresAt: number } | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [expired, setExpired] = useState(false);
  const [agenda, setAgenda] = useState<{ date: string; events: CalendarEvent[] } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [saving, setSaving] = useState(false);
  const [issue, setIssue] = useState('');
  const [draftIssue, setDraftIssue] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  const { start, end, slots } = useMemo(() => daySlots(date), [date]);

  const backlog = useMemo(() => [...projects]
    .filter((project) => project.status !== 'bin' && project.category !== 'bin')
    .sort((a, b) => statuses[a.status] - statuses[b.status] || a.name.localeCompare(b.name))
    .map((project) => ({
      project,
      tasks: ([
        ['Development', project.devKpis],
        ['Marketing', project.marketingKpis],
      ] as const).flatMap(([track, kpis]) => kpis.filter(isPending).map((kpi): Task => ({
        key: JSON.stringify([project.id, track, kpi.id]), projectId: project.id,
        projectName: project.name, label: kpi.label, track,
      }))),
    })), [projects]);
  const tasks = useMemo(() => new Map(backlog.flatMap(({ tasks }) => tasks.map((task) => [task.key, task]))), [backlog]);
  const visibleBacklog = backlog.map(({ project, tasks }) => ({
    project, tasks: tasks.filter((task) => `${task.projectName} ${task.label} ${task.track}`
      .toLowerCase().includes(filter.trim().toLowerCase())),
  })).filter(({ tasks }) => tasks.length);
  const activeTask = selectedTask ? tasks.get(selectedTask) : undefined;
  const events = agenda?.date === date ? agenda.events : [];
  const allDay = events.filter((event) => event.start.date);
  const booked = new Set(events.map((event) => event.extendedProperties?.private?.mastermindKpi));
  const eventsBySlot = new Map<number, CalendarEvent[]>();
  const busySlots = new Set<number>();
  for (const event of events) {
    const range = eventRange(event);
    if (event.start.dateTime) {
      const bucket = Math.max(start, start + Math.floor((range.start - start) / (SLOT_MINUTES * 60_000)) * SLOT_MINUTES * 60_000);
      eventsBySlot.set(bucket, [...(eventsBySlot.get(bucket) ?? []), event]);
    }
    if (event.transparency === 'transparent') continue;
    for (const slot of slots) {
      if (range.start < slot.end && range.end > slot.start) busySlots.add(slot.start);
    }
  }

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadCalendarIdentity().then((api) => {
      if (!cancelled) setIdentity(api);
    }).catch((error: Error) => {
      if (!cancelled) setIssue(error.message);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!connection) return;
    const timer = window.setTimeout(() => {
      setConnection(null);
      setAgenda(null);
      setExpired(true);
    }, Math.max(0, connection.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [connection]);

  useEffect(() => {
    if (!connection || !active) return;
    const controller = new AbortController();
    listCalendarEvents(connection.token, start, end, controller.signal).then((events) => {
      if (!controller.signal.aborted) {
        setAgenda({ date, events });
        setIssue('');
      }
    }).catch((error: Error) => {
      if (controller.signal.aborted) return;
      if (error instanceof CalendarApiError && error.status === 401) {
        setConnection(null);
        setAgenda(null);
        setExpired(true);
      }
      setIssue(error.message);
    });
    return () => controller.abort();
  }, [active, connection, date, end, refresh, start]);

  useEffect(() => {
    if (!active) return;
    const element = grid.current;
    const morning = element?.querySelector<HTMLElement>('[data-slot-time="08:00"]');
    if (element && morning) element.scrollTop = morning.offsetTop;
  }, [active, date]);

  useEffect(() => {
    if (draft && !dialog.current?.open) dialog.current?.showModal();
    if (!draft && dialog.current?.open) dialog.current.close();
  }, [draft]);

  async function connect() {
    if (!clientId || connecting) return;
    setConnecting(true);
    setIssue('');
    try {
      const api = identity ?? await loadCalendarIdentity();
      const access = await requestCalendarAccess(api, clientId, expired);
      if (!mounted.current) return;
      setIdentity(api);
      setAgenda(null);
      setConnection(access);
      setExpired(false);
    } catch (error) {
      if (mounted.current) setIssue(error instanceof Error ? error.message : 'Could not connect Google Calendar.');
    } finally {
      if (mounted.current) setConnecting(false);
    }
  }

  function editSlot(start: number, task?: Task) {
    if (!connection || agenda?.date !== date) return;
    setDraftIssue('');
    setAnnouncement('');
    setDraft({
      id: window.crypto.randomUUID().replaceAll('-', ''),
      start,
      duration: SLOT_MINUTES,
      title: task ? `${task.label} · ${task.projectName}`.slice(0, 180) : '',
      task,
    });
  }

  function drop(event: DragEvent<HTMLButtonElement>, start: number) {
    const task = tasks.get(event.dataTransfer.getData(dragType));
    event.preventDefault();
    setDragSlot(null);
    if (task) editSlot(start, task);
  }

  function changeDate(next: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(next) || !Number.isFinite(Date.parse(next))) return;
    setDate(next);
    setIssue('');
    setAnnouncement('');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!connection || !draft || saving || !draft.title.trim()) return;
    const blockEnd = draft.start + draft.duration * 60_000;
    if (blockEnd > end) {
      setDraftIssue('Choose a duration that fits before midnight.');
      return;
    }
    setSaving(true);
    setDraftIssue('');
    try {
      const current = await listCalendarEvents(connection.token, draft.start, blockEnd);
      if (current.some((event) => event.id !== draft.id && overlaps(event, draft.start, blockEnd))) {
        setDraftIssue('This block overlaps an existing event. Choose another time or shorten it.');
        setRefresh((version) => version + 1);
        return;
      }
      const existing = current.find((event) => event.id === draft.id);
      const saved = existing ?? await addCalendarEvent(connection.token, { ...draft, title: draft.title.trim() });
      if (!mounted.current) return;
      setAgenda((previous) => ({
        date,
        events: [...(previous?.date === date ? previous.events.filter((event) => event.id !== saved.id) : []), saved],
      }));
      setDraft(null);
      setSelectedTask(null);
      setAnnouncement(`Added to Google Calendar at ${timeLabel(draft.start)}.`);
      setRefresh((version) => version + 1);
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof CalendarApiError && error.status === 401) {
        setConnection(null);
        setAgenda(null);
        setExpired(true);
        setDraft(null);
        setIssue(error.message);
      } else {
        setDraftIssue(error instanceof Error ? error.message : 'Could not add this event.');
      }
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  const ready = Boolean(connection && agenda?.date === date);
  const firstFreeSlot = slots.find((slot) => slot.time >= '08:00' && !busySlots.has(slot.start)) ??
    slots.find((slot) => !busySlots.has(slot.start));
  const googleDay = `https://calendar.google.com/calendar/r/day/${date.replaceAll('-', '/')}`;
  const saveConflict = draft && events.some((event) => event.id !== draft.id &&
    overlaps(event, draft.start, draft.start + draft.duration * 60_000));

  return (
    <section className="mm-cal" hidden={!active} aria-labelledby="mm-cal-heading">
      <header className="mm-cal-header">
        <div>
          <h2 className="mm-serif" id="mm-cal-heading"><CalendarDays aria-hidden="true" size={24} /> Calendar</h2>
          <p>Plan your KPIs around your Google Calendar events.</p>
        </div>
        <div className="mm-cal-actions">
          <a className="mm-btn" href={googleDay} target="_blank" rel="noreferrer">
            Open Google Calendar <ExternalLink size={14} aria-hidden="true" />
          </a>
          {connection ? (
            <button className="mm-btn" type="button" onClick={() => {
              setConnection(null);
              setAgenda(null);
              setIssue('');
              setAnnouncement('');
            }}>Disconnect</button>
          ) : (
            <button className="mm-btn mm-btn-gold" type="button" disabled={!clientId || connecting} onClick={() => void connect()}>
              {connecting ? 'Connecting…' : expired ? 'Reconnect Google Calendar' : 'Connect Google Calendar'}
            </button>
          )}
        </div>
      </header>
      {(!connection || issue) && (
        <p className="mm-cal-status" role={issue ? 'alert' : 'status'}>
          {issue || (!clientId ? 'Google Calendar isn’t configured for this site yet.' :
            expired ? 'Calendar access expired. Reconnect to keep scheduling.' :
              'Connect your Google account to see your events and book time on your primary calendar.')}
        </p>
      )}
      {announcement && <p className="mm-cal-feedback" role="status">{announcement}</p>}
      <div className="mm-cal-layout">
        <aside className="mm-cal-backlog" aria-label="KPI backlog">
          <div className="mm-cal-backlog-header">
            <h3>KPI backlog <span>{tasks.size}</span></h3>
            <p>Drag a KPI to a free slot, or select it and choose a time.</p>
            <input type="search" className="mm-input" aria-label="Find a project or KPI" placeholder="Find a project or KPI"
              value={filter} onChange={(event) => setFilter(event.target.value)} />
          </div>
          <div className="mm-cal-task-list">
            {visibleBacklog.length === 0 && (
              <p className="mm-cal-empty">{filter ? 'No KPIs match your search.' : 'No unfinished KPIs in your projects.'}</p>
            )}
            {visibleBacklog.map(({ project, tasks }) => (
              <div className="mm-cal-project" key={project.id}>
                <h4><span aria-hidden="true">{project.emoji} </span>{project.name}</h4>
                {tasks.map((task) => (
                  <button key={task.key} type="button" className="mm-cal-task" aria-pressed={selectedTask === task.key}
                    draggable={ready}
                    onClick={() => setSelectedTask((selected) => selected === task.key ? null : task.key)}
                    onDragStart={(event) => {
                      event.dataTransfer.setData(dragType, task.key);
                      event.dataTransfer.effectAllowed = 'copy';
                    }}
                    onDragEnd={() => setDragSlot(null)}>
                    <GripVertical size={16} aria-hidden="true" />
                    <span>{task.label}<small>{task.track}{booked.has(task.key) ? ' · Booked on this day' : ''}</small></span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </aside>
        <div className="mm-cal-day">
          <div className="mm-cal-day-toolbar">
            <div>
              <h3>{dateLabel.format(new Date(date))}</h3>
              <p>London time · 15-minute slots</p>
            </div>
            <div className="mm-cal-actions">
              <button className="mm-btn" type="button" onClick={() => changeDate(shiftDate(date, -1))} aria-label="Previous day"><ChevronLeft size={16} /></button>
              <button className="mm-btn" type="button" onClick={() => changeDate(londonDate())}>Today</button>
              <button className="mm-btn" type="button" onClick={() => changeDate(shiftDate(date, 1))} aria-label="Next day"><ChevronRight size={16} /></button>
              <input className="mm-input mm-cal-date" type="date" aria-label="Jump to date" value={date} onChange={(event) => changeDate(event.target.value)} />
              {connection && <button className="mm-btn" type="button" aria-label="Refresh events" onClick={() => setRefresh((v) => v + 1)}><RefreshCw size={15} /></button>}
              <button className="mm-btn mm-btn-gold" type="button" disabled={!ready || !firstFreeSlot} onClick={() => {
                if (firstFreeSlot) editSlot(firstFreeSlot.start);
              }}><Plus size={16} aria-hidden="true" /> Add event</button>
            </div>
          </div>
          {activeTask && <p className="mm-cal-selection" role="status">Selected: <strong>{activeTask.label}</strong>. Choose a free slot.</p>}
          {allDay.length > 0 && (
            <div className="mm-cal-all-day"><span>All day</span>{allDay.map((event) => <EventChip key={event.id} event={event} allDay />)}</div>
          )}
          {connection && !ready && !issue && <p className="mm-cal-selection" role="status">Loading Google Calendar events…</p>}
          <div className="mm-cal-grid" ref={grid} aria-label="Calendar time slots">
            {slots.map((slot) => {
              const busy = busySlots.has(slot.start);
              return (
                <div className="mm-cal-slot-row" data-hour={slot.time.endsWith(':00')} data-slot-time={slot.time}
                  data-busy={busy} key={slot.start}>
                  <span className="mm-cal-time">{slot.label}</span>
                  <div className="mm-cal-slot-content">
                    <button className="mm-cal-slot" type="button" disabled={!ready || busy}
                      data-drop={dragSlot === slot.start}
                      aria-label={busy ? `${slot.label}, busy` : `${slot.label}, ${activeTask ? 'schedule selected KPI' : 'add event'}`}
                      onClick={() => editSlot(slot.start, activeTask)}
                      onDragOver={(event) => {
                        if (ready && !busy && event.dataTransfer.types.includes(dragType)) {
                          event.preventDefault();
                          event.dataTransfer.dropEffect = 'copy';
                          setDragSlot(slot.start);
                        }
                      }}
                      onDragLeave={() => setDragSlot(null)}
                      onDrop={(event) => drop(event, slot.start)}
                    >{ready && !busy && <Plus size={14} aria-hidden="true" />}</button>
                    {eventsBySlot.get(slot.start)?.map((event) => <EventChip key={event.id} event={event} />)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <dialog className="mm-cal-dialog" ref={dialog} aria-labelledby="mm-cal-event-heading"
        onCancel={(event) => { if (saving) event.preventDefault(); }}
        onClose={() => setDraft(null)}>
        {draft && (
          <form className="mm-cal-form" onSubmit={(event) => void save(event)}>
            <div className="mm-cal-form-head">
              <div><h3 id="mm-cal-event-heading">{draft.task ? 'Schedule KPI' : 'Add event'}</h3><p>{dateLabel.format(new Date(date))} · London time</p></div>
              <button className="mm-btn" type="button" aria-label="Close event form" disabled={saving} onClick={() => setDraft(null)}><X size={17} /></button>
            </div>
            <label>Event title<input autoFocus required maxLength={180} disabled={saving} className="mm-input" value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
            <div className="mm-cal-form-times">
              <label>Starts<select className="mm-select" disabled={saving} value={draft.start}
                onChange={(event) => { setDraftIssue(''); setDraft({ ...draft, start: Number(event.target.value) }); }}>
                {slots.map((slot) => <option key={slot.start} value={slot.start} disabled={busySlots.has(slot.start)}>{slot.label}</option>)}
              </select></label>
              <label>Duration<select className="mm-select" disabled={saving} value={draft.duration}
                onChange={(event) => { setDraftIssue(''); setDraft({ ...draft, duration: Number(event.target.value) }); }}>
                {[15, 30, 45, 60, 75, 90, 105, 120].map((minutes) => <option key={minutes} value={minutes}>{minutes} min</option>)}
              </select></label>
            </div>
            {(draftIssue || saveConflict) && <p className="mm-cal-form-error" role="alert">{draftIssue || 'This time overlaps another event.'}</p>}
            <button className="mm-btn mm-btn-gold" type="submit" disabled={!connection || saving || !draft.title.trim() || Boolean(saveConflict)}>
              {saving ? 'Saving…' : 'Save to Google Calendar'}
            </button>
          </form>
        )}
      </dialog>
    </section>
  );
}
