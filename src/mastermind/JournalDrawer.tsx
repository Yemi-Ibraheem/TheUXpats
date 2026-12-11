import { useEffect, useState } from 'react';
import { BookOpen, Calendar, Plus, Save, X } from 'lucide-react';
import { getTodayKey, type JournalEntry } from './types';

interface JournalDrawerProps {
  open: boolean;
  entries: JournalEntry[];
  onClose: () => void;
  onSaveEntry: (entry: JournalEntry) => void;
}

const MOODS: { value: JournalEntry['mood']; label: string }[] = [
  { value: 'fired-up', label: '🔥 Fired Up' },
  { value: 'locked-in', label: '⚔️ Locked In' },
  { value: 'steady', label: '🛡️ Steady' },
  { value: 'tired', label: '⛺ Low Stamina' },
];

export function JournalDrawer({ open, entries, onClose, onSaveEntry }: JournalDrawerProps) {
  const todayKey = getTodayKey();
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [mood, setMood] = useState<JournalEntry['mood']>('locked-in');
  const [topStrike, setTopStrike] = useState('');
  const [wins, setWins] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    const found = entries.find((e) => e.date === selectedDate);
    if (found) {
      setMood(found.mood);
      setTopStrike(found.topStrike);
      setWins(found.wins);
      setNotes(found.notes);
    } else {
      setMood('locked-in');
      setTopStrike('');
      setWins('');
      setNotes('');
    }
  }, [open, selectedDate, entries]);

  if (!open) return null;

  const sortedEntries = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  const handleSave = () => {
    const existing = entries.find((e) => e.date === selectedDate);
    onSaveEntry({
      id: existing?.id || `j-${selectedDate}`,
      date: selectedDate,
      mood,
      topStrike: topStrike.trim(),
      wins: wins.trim(),
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="mm-drawer-backdrop" onClick={onClose}>
      <div className="mm-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="mm-drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <BookOpen size={19} color="var(--mm-gold-bright)" />
            <div>
              <h2 className="mm-serif" style={{ fontSize: '1.15rem', margin: 0 }}>
                Captain&apos;s Daily Journal
              </h2>
              <div style={{ fontSize: '0.75rem', color: 'var(--mm-muted)' }}>
                Morning focus, daily strikes &amp; reflections (+25 XP/day)
              </div>
            </div>
          </div>
          <button type="button" className="mm-btn mm-btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="mm-drawer-body">
          {/* Date Picker + Quick Jump */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.6rem',
              marginBottom: '1rem',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Calendar size={15} color="var(--mm-gold)" />
              <input
                type="date"
                className="mm-input mm-mono"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>
            {selectedDate !== todayKey && (
              <button
                type="button"
                className="mm-btn mm-btn-sm"
                onClick={() => setSelectedDate(todayKey)}
              >
                <Plus size={13} /> Jump to Today
              </button>
            )}
          </div>

          {/* Mood Pills */}
          <div className="mm-field-group">
            <label className="mm-field-label">Morning Stamina / State</label>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              {MOODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  className={`mm-btn mm-btn-sm ${mood === m.value ? 'mm-btn-gold' : ''}`}
                  onClick={() => setMood(m.value)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mm-field-group">
            <label className="mm-field-label">Today&apos;s #1 Strike (Must-Win Move)</label>
            <input
              className="mm-input"
              style={{ width: '100%' }}
              placeholder="What single move advances your biggest quest today?"
              value={topStrike}
              onChange={(e) => setTopStrike(e.target.value)}
            />
          </div>

          <div className="mm-field-group">
            <label className="mm-field-label">Wins &amp; Progress Logged</label>
            <textarea
              className="mm-textarea"
              style={{ width: '100%', minHeight: '85px', resize: 'vertical' }}
              placeholder="Shipped features, client calls, milestones cleared..."
              value={wins}
              onChange={(e) => setWins(e.target.value)}
            />
          </div>

          <div className="mm-field-group">
            <label className="mm-field-label">Daily Journal Notes / Brain Dump</label>
            <textarea
              className="mm-textarea"
              style={{ width: '100%', minHeight: '150px', resize: 'vertical' }}
              placeholder="Freeform notes, ideas, blockers, lessons from today..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="mm-btn mm-btn-gold"
            style={{ width: '100%', justifyContent: 'center', padding: '0.68rem' }}
            onClick={handleSave}
          >
            <Save size={15} /> Save Journal Entry
          </button>

          {/* Recent Logs */}
          <div style={{ marginTop: '1.75rem' }}>
            <div className="mm-field-label" style={{ marginBottom: '0.65rem' }}>
              Recent Captain&apos;s Logs ({sortedEntries.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {sortedEntries.slice(0, 14).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedDate(entry.date)}
                  style={{
                    textAlign: 'left',
                    padding: '0.7rem 0.85rem',
                    borderRadius: '10px',
                    background:
                      entry.date === selectedDate
                        ? 'rgba(217, 164, 65, 0.14)'
                        : 'rgba(255, 245, 225, 0.03)',
                    border:
                      entry.date === selectedDate
                        ? '1px solid rgba(217, 164, 65, 0.45)'
                        : '1px solid rgba(255, 245, 225, 0.08)',
                    color: 'var(--mm-parchment)',
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.74rem',
                      marginBottom: '0.2rem',
                    }}
                  >
                    <span className="mm-mono" style={{ color: 'var(--mm-gold-bright)' }}>
                      {entry.date}
                    </span>
                    <span style={{ color: 'var(--mm-muted)' }}>
                      {MOODS.find((m) => m.value === entry.mood)?.label}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: '0.82rem',
                      color: '#dfd5c3',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {entry.topStrike || entry.notes || 'Empty log'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
