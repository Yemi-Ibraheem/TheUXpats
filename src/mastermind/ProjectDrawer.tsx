import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  ExternalLink,
  Flame,
  GripVertical,
  Hammer,
  Megaphone,
  Plus,
  Save,
  Settings2,
  Shield,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  NOTION_KPI_PAGES,
  REWARD_OPTIONS,
  STATUS_META,
  activateIfWaitingOrBlocked,
  calculateProjectDualProgress,
  getRewardImage,
  type CampaignPhase,
  type MastermindProject,
  type ProjectCategory,
  type ProjectStatus,
  type QuestKPI,
  type RewardPresetId,
} from './types';

interface ProjectDrawerProps {
  project: MastermindProject | null;
  onClose: () => void;
  onSave: (updated: MastermindProject) => void;
  onDelete: (id: string) => void;
  onStartFocus: (id: string) => void;
}

type DrawerTab = 'dev' | 'marketing' | 'settings';

export function ProjectDrawer({
  project,
  onClose,
  onSave,
  onDelete,
  onStartFocus,
}: ProjectDrawerProps) {
  const [draft, setDraft] = useState<MastermindProject | null>(project);
  const [tab, setTab] = useState<DrawerTab>('dev');
  const [newStepLabel, setNewStepLabel] = useState('');
  const [newMetricLabel, setNewMetricLabel] = useState('');
  const [newMetricTarget, setNewMetricTarget] = useState('100');
  const [newMetricPrefix, setNewMetricPrefix] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    if (project) {
      setDraft(JSON.parse(JSON.stringify(project)));
      setTab(project.phaseMode === 'marketing' ? 'marketing' : 'dev');
    } else {
      setDraft(null);
    }
  }, [project]);

  if (!draft) return null;

  const dual = calculateProjectDualProgress(draft);

  const updateField = <K extends keyof MastermindProject>(
    key: K,
    value: MastermindProject[K]
  ) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const trackKey: 'devKpis' | 'marketingKpis' =
    tab === 'marketing' ? 'marketingKpis' : 'devKpis';

  const updateTrackKpi = (
    key: 'devKpis' | 'marketingKpis',
    idx: number,
    patch: Partial<QuestKPI>
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const list = [...(prev[key] || [])];
      const prevItem = list[idx];
      const nextItem = { ...prevItem, ...patch };
      list[idx] = nextItem;
      const progressed =
        (prevItem?.kind === 'step' && patch.done === true && !prevItem.done) ||
        (prevItem?.kind === 'metric' &&
          typeof patch.current === 'number' &&
          patch.current > (prevItem.current ?? 0));
      const next: MastermindProject = {
        ...prev,
        status: progressed ? activateIfWaitingOrBlocked(prev.status) : prev.status,
        [key]: list,
      };
      // Auto-unlock Hashirama if all Dev KPIs hit 100%
      if (key === 'devKpis') {
        const devProg = calculateProjectDualProgress(next).dev;
        if (devProg.totalCount > 0 && devProg.percent === 100) {
          next.isHashirama = true;
        }
      }
      return next;
    });
  };

  const removeTrackKpi = (key: 'devKpis' | 'marketingKpis', idx: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [key]: (prev[key] || []).filter((_, i) => i !== idx),
      };
    });
  };

  const moveTrackKpi = (
    key: 'devKpis' | 'marketingKpis',
    fromIdx: number,
    toIdx: number
  ) => {
    if (fromIdx === toIdx) return;
    setDraft((prev) => {
      if (!prev) return prev;
      const list = [...(prev[key] || [])];
      if (fromIdx < 0 || fromIdx >= list.length || toIdx < 0 || toIdx >= list.length) {
        return prev;
      }
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, [key]: list };
    });
  };

  const addStepKpi = (key: 'devKpis' | 'marketingKpis') => {
    if (!newStepLabel.trim()) return;
    setDraft((prev) => {
      if (!prev) return prev;
      const nextItem: QuestKPI = {
        id: `${key}-${Date.now()}`,
        label: newStepLabel.trim(),
        kind: 'step',
        done: false,
      };
      return { ...prev, [key]: [...(prev[key] || []), nextItem] };
    });
    setNewStepLabel('');
  };

  const addMetricKpi = (key: 'devKpis' | 'marketingKpis') => {
    if (!newMetricLabel.trim()) return;
    setDraft((prev) => {
      if (!prev) return prev;
      const nextItem: QuestKPI = {
        id: `${key}-m-${Date.now()}`,
        label: newMetricLabel.trim(),
        kind: 'metric',
        current: 0,
        target: Math.max(1, Number(newMetricTarget) || 100),
        prefix: newMetricPrefix.trim() || undefined,
      };
      return { ...prev, [key]: [...(prev[key] || []), nextItem] };
    });
    setNewMetricLabel('');
    setNewMetricTarget('100');
    setNewMetricPrefix('');
  };

  const selectRewardPreset = (presetId: RewardPresetId) => {
    const found = REWARD_OPTIONS.find((r) => r.id === presetId);
    if (!found) return;
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            rewardPreset: found.id,
            rewardLabel: found.label,
            ceilingTier: found.tier,
            customRewardImage: '',
          }
        : prev
    );
  };

  const renderKpiTrackEditor = (
    key: 'devKpis' | 'marketingKpis',
    goalField: 'devGoal' | 'marketingGoal',
    accentColor: string,
    title: string,
    subtitle: string
  ) => {
    const list = draft[key] || [];
    const prog = key === 'devKpis' ? dual.dev : dual.marketing;

    return (
      <>
        <div
          style={{
            padding: '0.8rem 0.95rem',
            borderRadius: '12px',
            background: 'rgba(10, 9, 8, 0.65)',
            border: `1px solid ${accentColor}`,
            marginBottom: '1rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
            <span className="mm-eyebrow" style={{ color: accentColor }}>
              {title}
            </span>
            <span className="mm-mono" style={{ fontSize: '0.78rem', fontWeight: 700, color: accentColor }}>
              LV {prog.level} / 100 ({prog.completedCount}/{prog.totalCount} KPIs)
            </span>
          </div>
          <div className="mm-xp-track" style={{ marginBottom: '0.45rem' }}>
            <div
              className={`mm-xp-fill ${key === 'marketingKpis' ? 'phase-marketing' : ''}`}
              style={{ width: `${prog.level}%` }}
            />
            <div className="mm-xp-notches" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ fontSize: '0.73rem', color: 'var(--mm-muted)' }}>{subtitle}</div>
            <a
              href={key === 'devKpis' ? NOTION_KPI_PAGES.devUrl : NOTION_KPI_PAGES.marketingUrl}
              target="_blank"
              rel="noreferrer"
              className="mm-btn mm-btn-sm"
              style={{ fontSize: '0.68rem', padding: '0.22rem 0.5rem' }}
              title="Open linked Notion KPI checklist page"
            >
              {key === 'devKpis' ? 'KPIs Development' : 'KPIs Marketing'} <ExternalLink size={10} />
            </a>
          </div>
        </div>

        <div className="mm-field-group">
          <label className="mm-field-label">
            {key === 'devKpis' ? 'Development End Goal (Release Target)' : 'Marketing End Goal (Growth Target)'}
          </label>
          <input
            className="mm-input"
            style={{ width: '100%' }}
            value={draft[goalField] || ''}
            onChange={(e) => updateField(goalField, e.target.value)}
          />
        </div>

        {/* Reorderable KPI List (Drag handle + Up/Down controls) */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.45rem',
          }}
        >
          <span className="mm-field-label" style={{ marginBottom: 0 }}>
            KPIs (Drag or use ↑↓ to reorder)
          </span>
          <span style={{ fontSize: '0.68rem', color: 'var(--mm-dim)' }}>
            Top items appear first on your morning card
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
          {list.map((item, idx) => {
            const isDropTarget = dragOverIndex === idx && dragIndex !== null && dragIndex !== idx;
            const dragHandlers = {
              draggable: true,
              onDragStart: () => setDragIndex(idx),
              onDragOver: (e: React.DragEvent) => {
                e.preventDefault();
                if (dragOverIndex !== idx) setDragOverIndex(idx);
              },
              onDrop: (e: React.DragEvent) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== idx) {
                  moveTrackKpi(key, dragIndex, idx);
                }
                setDragIndex(null);
                setDragOverIndex(null);
              },
              onDragEnd: () => {
                setDragIndex(null);
                setDragOverIndex(null);
              },
            };

            const reorderButtons = (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.18rem' }}>
                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  style={{ padding: '0.2rem 0.28rem' }}
                  disabled={idx === 0}
                  onClick={() => moveTrackKpi(key, idx, idx - 1)}
                  title="Move up"
                  aria-label="Move KPI up"
                >
                  <ArrowUp size={11} />
                </button>
                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  style={{ padding: '0.2rem 0.28rem' }}
                  disabled={idx === list.length - 1}
                  onClick={() => moveTrackKpi(key, idx, idx + 1)}
                  title="Move down"
                  aria-label="Move KPI down"
                >
                  <ArrowDown size={11} />
                </button>
              </div>
            );

            return item.kind === 'step' ? (
              <div
                key={item.id}
                {...dragHandlers}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.48rem 0.56rem',
                  borderRadius: '10px',
                  background: item.done ? 'rgba(72, 168, 111, 0.12)' : 'rgba(255,245,225,0.03)',
                  border: isDropTarget
                    ? '1.5px dashed var(--mm-gold-bright)'
                    : item.done
                    ? '1px solid rgba(72, 168, 111, 0.36)'
                    : '1px solid rgba(255,245,225,0.08)',
                  opacity: dragIndex === idx ? 0.5 : 1,
                }}
              >
                <span
                  style={{
                    cursor: 'grab',
                    color: 'var(--mm-dim)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    flexShrink: 0,
                  }}
                  title="Drag to reorder"
                >
                  <GripVertical size={14} />
                </span>
                <button
                  type="button"
                  onClick={() => updateTrackKpi(key, idx, { done: !item.done })}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: item.done ? 'var(--mm-emerald-glow)' : 'var(--mm-dim)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                  aria-label="Toggle step KPI"
                >
                  {item.done ? <CheckSquare size={17} /> : <Square size={17} />}
                </button>
                <input
                  className="mm-input"
                  style={{
                    flex: 1,
                    background: 'transparent',
                    borderColor: 'transparent',
                    padding: '0.2rem 0.3rem',
                    textDecoration: item.done ? 'line-through' : 'none',
                    color: item.done ? 'var(--mm-emerald-glow)' : 'var(--mm-parchment)',
                  }}
                  value={item.label}
                  onChange={(e) => updateTrackKpi(key, idx, { label: e.target.value })}
                />
                {reorderButtons}
                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  style={{ padding: '0.22rem 0.34rem' }}
                  onClick={() => removeTrackKpi(key, idx)}
                  aria-label="Remove KPI"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ) : (
              <div
                key={item.id}
                {...dragHandlers}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'auto 1.45fr 0.65fr 0.65fr 0.42fr auto auto',
                  gap: '0.34rem',
                  alignItems: 'center',
                  padding: '0.48rem',
                  borderRadius: '10px',
                  background: 'rgba(10,9,8,0.62)',
                  border: isDropTarget
                    ? '1.5px dashed var(--mm-gold-bright)'
                    : '1px solid rgba(217, 164, 65, 0.2)',
                  opacity: dragIndex === idx ? 0.5 : 1,
                }}
              >
                <span
                  style={{
                    cursor: 'grab',
                    color: 'var(--mm-dim)',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                  title="Drag to reorder"
                >
                  <GripVertical size={14} />
                </span>
                <input
                  className="mm-input"
                  value={item.label}
                  placeholder="Metric KPI"
                  onChange={(e) => updateTrackKpi(key, idx, { label: e.target.value })}
                />
                <input
                  type="number"
                  className="mm-input mm-mono"
                  value={item.current ?? 0}
                  title="Current value"
                  onChange={(e) =>
                    updateTrackKpi(key, idx, { current: Number(e.target.value) || 0 })
                  }
                />
                <input
                  type="number"
                  className="mm-input mm-mono"
                  value={item.target ?? 100}
                  title="Target value"
                  onChange={(e) =>
                    updateTrackKpi(key, idx, { target: Math.max(1, Number(e.target.value) || 1) })
                  }
                />
                <input
                  className="mm-input"
                  value={item.prefix || ''}
                  placeholder="£"
                  title="Prefix"
                  onChange={(e) => updateTrackKpi(key, idx, { prefix: e.target.value })}
                />
                {reorderButtons}
                <button
                  type="button"
                  className="mm-btn mm-btn-sm mm-btn-danger"
                  style={{ padding: '0.26rem 0.36rem' }}
                  onClick={() => removeTrackKpi(key, idx)}
                  aria-label="Remove metric KPI"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
          {list.length === 0 && (
            <div style={{ fontSize: '0.8rem', color: 'var(--mm-muted)' }}>
              No KPIs in this track yet — add a checklist step or numeric goal below.
            </div>
          )}
        </div>

        {/* Add Step KPI */}
        <div
          style={{
            padding: '0.75rem',
            borderRadius: '12px',
            background: 'rgba(255,245,225,0.03)',
            border: '1px solid rgba(255,245,225,0.08)',
            marginBottom: '0.7rem',
          }}
        >
          <label className="mm-field-label">+ Add Checklist Step KPI</label>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <input
              className="mm-input"
              style={{ flex: 1 }}
              placeholder="e.g., Build interactive prototype, Film launch reel..."
              value={newStepLabel}
              onChange={(e) => setNewStepLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addStepKpi(key);
                }
              }}
            />
            <button type="button" className="mm-btn" onClick={() => addStepKpi(key)}>
              <Plus size={14} /> Step
            </button>
          </div>
        </div>

        {/* Add Numeric Metric KPI */}
        <div
          style={{
            padding: '0.75rem',
            borderRadius: '12px',
            background: 'rgba(255,245,225,0.03)',
            border: '1px solid rgba(255,245,225,0.08)',
          }}
        >
          <label className="mm-field-label">+ Add Numeric Target KPI</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 0.7fr 0.45fr auto', gap: '0.4rem' }}>
            <input
              className="mm-input"
              placeholder="e.g., Beta testers, TikToks, MRR"
              value={newMetricLabel}
              onChange={(e) => setNewMetricLabel(e.target.value)}
            />
            <input
              type="number"
              className="mm-input mm-mono"
              placeholder="Target"
              value={newMetricTarget}
              onChange={(e) => setNewMetricTarget(e.target.value)}
            />
            <input
              className="mm-input"
              placeholder="£"
              value={newMetricPrefix}
              onChange={(e) => setNewMetricPrefix(e.target.value)}
            />
            <button type="button" className="mm-btn" onClick={() => addMetricKpi(key)}>
              <Plus size={14} /> Metric
            </button>
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="mm-drawer-backdrop" onClick={onClose}>
      <div className="mm-drawer" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="mm-drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
            <span className="mm-quest-emoji">{draft.emoji}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <h2 className="mm-serif" style={{ fontSize: '1.12rem', margin: 0 }}>
                  {draft.name}
                </h2>
                {draft.isHashirama ? (
                  <span className="mm-hashirama-badge">
                    <Flame size={10} /> Hashirama
                  </span>
                ) : (
                  draft.status !== 'blocked' &&
                  draft.status !== 'bin' && (
                    <span className="mm-rookie-badge">
                      <Shield size={10} /> Rookie
                    </span>
                  )
                )}
                <span
                  className={`mm-badge ${
                    draft.status === 'active'
                      ? 'mm-badge-active'
                      : draft.status === 'monitoring'
                      ? 'mm-badge-monitoring'
                      : draft.status === 'ready'
                      ? 'mm-badge-ready'
                      : 'mm-badge-blocked'
                  }`}
                >
                  {STATUS_META[draft.status].emoji} {STATUS_META[draft.status].rpgTag}
                </span>
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--mm-muted)', marginTop: '0.12rem' }}>
                <span style={{ color: '#8cc0ff' }}>Dev Lv {dual.dev.level}/100</span>
                {' · '}
                <span style={{ color: '#ffa588' }}>Mkt Lv {dual.marketing.level}/100</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {draft.notionUrl && (
              <a
                href={draft.notionUrl}
                target="_blank"
                rel="noreferrer"
                className="mm-btn mm-btn-sm"
                title="Open in Notion"
              >
                Notion <ExternalLink size={12} />
              </a>
            )}
            <button type="button" className="mm-btn mm-btn-sm" onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Mode Switcher + Drawer Tabs */}
        <div
          style={{
            padding: '0.8rem 1.4rem',
            borderBottom: '1px solid var(--mm-border)',
            background: 'rgba(15, 13, 11, 0.72)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            flexWrap: 'wrap',
          }}
        >
          <div className="mm-tabs">
            <button
              type="button"
              className={`mm-tab ${tab === 'dev' ? 'active' : ''}`}
              onClick={() => setTab('dev')}
            >
              <Hammer size={13} /> Dev Quests (Lv {dual.dev.level}/100)
            </button>
            <button
              type="button"
              className={`mm-tab ${tab === 'marketing' ? 'active' : ''}`}
              onClick={() => setTab('marketing')}
            >
              <Megaphone size={13} /> Marketing (Lv {dual.marketing.level}/100)
            </button>
            <button
              type="button"
              className={`mm-tab ${tab === 'settings' ? 'active' : ''}`}
              onClick={() => setTab('settings')}
            >
              <Settings2 size={13} /> Details &amp; Reward
            </button>
          </div>

          <button
            type="button"
            className="mm-btn mm-btn-sm mm-btn-emerald"
            onClick={() => {
              onStartFocus(draft.id);
              onClose();
            }}
          >
            ⏱ Focus
          </button>
        </div>

        {/* Drawer Body */}
        <div className="mm-drawer-body">
          {tab === 'dev' &&
            renderKpiTrackEditor(
              trackKey,
              'devGoal',
              '#589eff',
              'Stage 1 · Development Quests (Get Released)',
              'Completing 100% of Development Quests automatically unlocks the Hashirama released title.'
            )}

          {tab === 'marketing' &&
            renderKpiTrackEditor(
              trackKey,
              'marketingGoal',
              '#eb6c4c',
              'Stage 2 · Marketing Quests (Independent Leveling)',
              'Separate growth questline with its own goals, KPIs, and Marketing Level.'
            )}

          {tab === 'settings' && (
            <>
              {/* Active Campaign Mode & Hashirama Rank */}
              <div className="mm-grid-2 mm-field-group">
                <div>
                  <label className="mm-field-label">Active Campaign Mode (Card Color)</label>
                  <div style={{ display: 'flex', gap: '0.45rem' }}>
                    <button
                      type="button"
                      className={`mm-phase-pill developing`}
                      style={{
                        opacity: draft.phaseMode === 'developing' ? 1 : 0.45,
                        flex: 1,
                        justifyContent: 'center',
                      }}
                      onClick={() => updateField('phaseMode', 'developing' as CampaignPhase)}
                    >
                      ⚒ Developing
                    </button>
                    <button
                      type="button"
                      className={`mm-phase-pill marketing`}
                      style={{
                        opacity: draft.phaseMode === 'marketing' ? 1 : 0.45,
                        flex: 1,
                        justifyContent: 'center',
                      }}
                      onClick={() => updateField('phaseMode', 'marketing' as CampaignPhase)}
                    >
                      📣 Marketing
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mm-field-label">Hashirama Title (Released Rank)</label>
                  <button
                    type="button"
                    className={`mm-btn ${draft.isHashirama ? 'mm-btn-gold' : ''}`}
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={() => updateField('isHashirama', !draft.isHashirama)}
                  >
                    <Flame size={14} />
                    {draft.isHashirama ? 'Hashirama Unlocked ✓' : 'Grant Hashirama Title'}
                  </button>
                </div>
              </div>

              <div className="mm-grid-2 mm-field-group">
                <div>
                  <label className="mm-field-label">Project Name</label>
                  <input
                    className="mm-input"
                    style={{ width: '100%' }}
                    value={draft.name}
                    onChange={(e) => updateField('name', e.target.value)}
                  />
                </div>
                <div className="mm-grid-2">
                  <div>
                    <label className="mm-field-label">Emoji</label>
                    <input
                      className="mm-input"
                      style={{ width: '100%', textAlign: 'center' }}
                      value={draft.emoji}
                      onChange={(e) => updateField('emoji', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mm-field-label">Status Legend</label>
                    <select
                      className="mm-select"
                      style={{ width: '100%' }}
                      value={draft.status}
                      onChange={(e) => updateField('status', e.target.value as ProjectStatus)}
                    >
                      {(Object.keys(STATUS_META) as ProjectStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {STATUS_META[st].emoji} {STATUS_META[st].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="mm-grid-2 mm-field-group">
                <div>
                  <label className="mm-field-label">Category / Realm</label>
                  <select
                    className="mm-select"
                    style={{ width: '100%' }}
                    value={draft.category}
                    onChange={(e) => updateField('category', e.target.value as ProjectCategory)}
                  >
                    {(Object.keys(CATEGORY_LABELS) as ProjectCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mm-field-label">Live Site URL</label>
                  <input
                    className="mm-input"
                    style={{ width: '100%' }}
                    placeholder="https://..."
                    value={draft.liveUrl || ''}
                    onChange={(e) => updateField('liveUrl', e.target.value)}
                  />
                </div>
              </div>

              <div className="mm-field-group">
                <label className="mm-field-label">Project Vision / Summary</label>
                <textarea
                  className="mm-textarea"
                  style={{ width: '100%', minHeight: '68px', resize: 'vertical' }}
                  value={draft.summary}
                  onChange={(e) => updateField('summary', e.target.value)}
                />
              </div>

              <div className="mm-field-group">
                <label className="mm-field-label">Direct Notion Page Link</label>
                <input
                  className="mm-input"
                  style={{ width: '100%' }}
                  placeholder="https://app.notion.com/p/..."
                  value={draft.notionUrl || ''}
                  onChange={(e) => updateField('notionUrl', e.target.value)}
                />
              </div>

              {draft.status === 'blocked' && (
                <div className="mm-field-group">
                  <label className="mm-field-label">Unlock Condition</label>
                  <input
                    className="mm-input"
                    style={{ width: '100%' }}
                    value={draft.unlockCondition || ''}
                    onChange={(e) => updateField('unlockCondition', e.target.value)}
                  />
                </div>
              )}

              {/* Revenue & Metrics */}
              <div className="mm-eyebrow" style={{ margin: '1.2rem 0 0.65rem' }}>
                Revenue &amp; Live Metrics
              </div>
              <div className="mm-grid-2 mm-field-group">
                <div>
                  <label className="mm-field-label">Currency</label>
                  <select
                    className="mm-select"
                    style={{ width: '100%' }}
                    value={draft.metrics.currency}
                    onChange={(e) =>
                      updateField('metrics', {
                        ...draft.metrics,
                        currency: e.target.value as '£' | '$',
                      })
                    }
                  >
                    <option value="£">GBP (£)</option>
                    <option value="$">USD ($)</option>
                  </select>
                </div>
                <div>
                  <label className="mm-field-label">Monthly Revenue (MRR)</label>
                  <input
                    type="number"
                    className="mm-input mm-mono"
                    style={{ width: '100%' }}
                    value={draft.metrics.mrr}
                    onChange={(e) =>
                      updateField('metrics', {
                        ...draft.metrics,
                        mrr: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              <div className="mm-grid-2 mm-field-group">
                <div>
                  <label className="mm-field-label">Total Revenue</label>
                  <input
                    type="number"
                    className="mm-input mm-mono"
                    style={{ width: '100%' }}
                    value={draft.metrics.totalRevenue}
                    onChange={(e) =>
                      updateField('metrics', {
                        ...draft.metrics,
                        totalRevenue: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="mm-field-label">Active Users / Clients</label>
                  <input
                    type="number"
                    className="mm-input mm-mono"
                    style={{ width: '100%' }}
                    value={draft.metrics.users}
                    onChange={(e) =>
                      updateField('metrics', {
                        ...draft.metrics,
                        users: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              {/* Reward Selector */}
              <div style={{ marginTop: '1.25rem' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '0.6rem',
                  }}
                >
                  <span className="mm-eyebrow">Motivational Reward (88×88px)</span>
                  <img
                    src={getRewardImage(draft)}
                    alt={draft.rewardLabel}
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 8,
                      objectFit: 'cover',
                      border: '1px solid var(--mm-gold)',
                    }}
                  />
                </div>

                <div className="mm-reward-picker">
                  {REWARD_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`mm-reward-option ${
                        draft.rewardPreset === opt.id && !draft.customRewardImage ? 'selected' : ''
                      }`}
                      onClick={() => selectRewardPreset(opt.id)}
                    >
                      <img src={opt.image} alt={opt.label} />
                      <span style={{ fontSize: '0.7rem', textAlign: 'center', lineHeight: 1.2 }}>
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="mm-grid-2" style={{ marginTop: '0.8rem' }}>
                  <div>
                    <label className="mm-field-label">Reward Caption</label>
                    <input
                      className="mm-input"
                      style={{ width: '100%' }}
                      value={draft.rewardLabel}
                      onChange={(e) => updateField('rewardLabel', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mm-field-label">Custom Image URL (optional)</label>
                    <input
                      className="mm-input"
                      style={{ width: '100%' }}
                      placeholder="https://..."
                      value={draft.customRewardImage || ''}
                      onChange={(e) => updateField('customRewardImage', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '0.95rem 1.4rem',
            borderTop: '1px solid var(--mm-border)',
            background: 'rgba(20, 17, 14, 0.96)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <button
            type="button"
            className="mm-btn mm-btn-danger"
            onClick={() => {
              if (window.confirm(`Delete "${draft.name}" from Mastermind?`)) {
                onDelete(draft.id);
              }
            }}
          >
            <Trash2 size={14} /> Delete
          </button>

          <button
            type="button"
            className="mm-btn mm-btn-gold"
            onClick={() =>
              onSave({
                ...draft,
                lastTouchedAt: new Date().toISOString(),
              })
            }
          >
            <Save size={14} /> Save Quest Changes
          </button>
        </div>
      </div>
    </div>
  );
}
