import { useEffect, useState } from 'react';
import { Flame, Pause, Play, RotateCcw, Timer, CheckCircle2 } from 'lucide-react';
import type { MastermindProject } from './types';

interface FocusTimerBarProps {
  projects: MastermindProject[];
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
  onStartSession?: (projectId: string) => void;
  onCompleteSession: (projectId: string, minutes: number) => void;
}

type TimerMode = 'pomodoro25' | 'deep50' | 'stopwatch';

export function FocusTimerBar({
  projects,
  selectedProjectId,
  onSelectProject,
  onStartSession,
  onCompleteSession,
}: FocusTimerBarProps) {
  const [mode, setMode] = useState<TimerMode>('pomodoro25');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  const selectableProjects = projects.filter((p) => p.status !== 'bin');
  const activeProj =
    selectableProjects.find((p) => p.id === selectedProjectId) || selectableProjects[0];

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      if (mode === 'stopwatch') {
        setElapsedSeconds((s) => s + 1);
      } else {
        setSecondsLeft((s) => {
          if (s <= 1) {
            setRunning(false);
            const mins = mode === 'pomodoro25' ? 25 : 50;
            if (activeProj) onCompleteSession(activeProj.id, mins);
            return mode === 'pomodoro25' ? 25 * 60 : 50 * 60;
          }
          return s - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running, mode, activeProj, onCompleteSession]);

  const switchMode = (nextMode: TimerMode) => {
    setRunning(false);
    setMode(nextMode);
    if (nextMode === 'pomodoro25') setSecondsLeft(25 * 60);
    else if (nextMode === 'deep50') setSecondsLeft(50 * 60);
    else setElapsedSeconds(0);
  };

  const resetTimer = () => {
    setRunning(false);
    if (mode === 'pomodoro25') setSecondsLeft(25 * 60);
    else if (mode === 'deep50') setSecondsLeft(50 * 60);
    else setElapsedSeconds(0);
  };

  const handleLogNow = () => {
    if (!activeProj) return;
    let mins = 0;
    if (mode === 'stopwatch') {
      mins = Math.max(1, Math.round(elapsedSeconds / 60));
      setElapsedSeconds(0);
    } else {
      const total = mode === 'pomodoro25' ? 25 * 60 : 50 * 60;
      const worked = total - secondsLeft;
      mins = Math.max(1, Math.round(worked / 60));
      setSecondsLeft(total);
    }
    setRunning(false);
    onCompleteSession(activeProj.id, mins);
  };

  const shownSeconds = mode === 'stopwatch' ? elapsedSeconds : secondsLeft;
  const minsText = String(Math.floor(shownSeconds / 60)).padStart(2, '0');
  const secsText = String(shownSeconds % 60).padStart(2, '0');

  const canLogEarly =
    mode === 'stopwatch'
      ? elapsedSeconds >= 30
      : secondsLeft < (mode === 'pomodoro25' ? 25 * 60 : 50 * 60) - 30;

  return (
    <div className="mm-panel">
      <div className="mm-panel-head">
        <span className="mm-eyebrow">
          <Timer size={13} /> Focus Forge Timer
        </span>
        <div style={{ display: 'flex', gap: '0.3rem' }}>
          <button
            type="button"
            className={`mm-btn mm-btn-sm ${mode === 'pomodoro25' ? 'mm-btn-gold' : ''}`}
            onClick={() => switchMode('pomodoro25')}
          >
            25m
          </button>
          <button
            type="button"
            className={`mm-btn mm-btn-sm ${mode === 'deep50' ? 'mm-btn-gold' : ''}`}
            onClick={() => switchMode('deep50')}
          >
            50m
          </button>
          <button
            type="button"
            className={`mm-btn mm-btn-sm ${mode === 'stopwatch' ? 'mm-btn-gold' : ''}`}
            onClick={() => switchMode('stopwatch')}
          >
            Stopwatch
          </button>
        </div>
      </div>

      <div className="mm-timer-row">
        <div className={`mm-timer-display ${running ? 'running' : ''}`}>
          {minsText}:{secsText}
        </div>

        <select
          className="mm-select"
          value={activeProj?.id || ''}
          onChange={(e) => {
            const nextId = e.target.value;
            onSelectProject(nextId);
            if (running && nextId) onStartSession?.(nextId);
          }}
          style={{ flex: 1, minWidth: '160px' }}
          aria-label="Project to focus on"
        >
          {selectableProjects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.emoji} {p.name}
            </option>
          ))}
        </select>

        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <button
            type="button"
            className={`mm-btn ${running ? '' : 'mm-btn-gold'}`}
            onClick={() => {
              if (!running && activeProj) {
                onStartSession?.(activeProj.id);
              }
              setRunning((r) => !r);
            }}
          >
            {running ? <Pause size={14} /> : <Play size={14} />}
            {running ? 'Pause' : 'Forge'}
          </button>
          {canLogEarly && (
            <button
              type="button"
              className="mm-btn mm-btn-emerald"
              onClick={handleLogNow}
              title="Log worked minutes and earn XP"
            >
              <CheckCircle2 size={14} /> Log XP
            </button>
          )}
          <button
            type="button"
            className="mm-btn"
            onClick={resetTimer}
            title="Reset timer"
            aria-label="Reset timer"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {activeProj && (
        <div
          style={{
            marginTop: '0.55rem',
            fontSize: '0.73rem',
            color: 'var(--mm-muted)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>
            <Flame size={12} style={{ display: 'inline', color: 'var(--mm-gold)', marginRight: 4 }} />
            Completing sprints logs focus time &amp; +5 XP/min directly into{' '}
            <strong style={{ color: 'var(--mm-parchment)' }}>{activeProj.name}</strong>.
          </span>
          <span className="mm-mono" style={{ color: 'var(--mm-gold-bright)' }}>
            {activeProj.focusMinutesLogged || 0}m logged
          </span>
        </div>
      )}
    </div>
  );
}
