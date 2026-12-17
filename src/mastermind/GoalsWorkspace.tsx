import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Flag,
  GripVertical,
  Plus,
  Save,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  GOAL_HORIZONS,
  GOAL_PILLARS,
  GOAL_STATUS_META,
  computeGoalProgress,
  type GoalHorizon,
  type GoalMilestone,
  type GoalPillar,
  type GoalStatus,
  type MastermindGoal,
} from './types';

interface GoalsWorkspaceProps {
  goals: MastermindGoal[];
  onChangeGoals: (nextGoals: MastermindGoal[], xpDelta?: number, toastMessage?: string) => void;
}

export function GoalsWorkspace({ goals, onChangeGoals }: GoalsWorkspaceProps) {
  const [horizonView, setHorizonView] = useState<'all' | GoalHorizon>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('all');
  const [quickAddKey, setQuickAddKey] = useState<string | null>(null);
  const [quickAddTitle, setQuickAddTitle] = useState('');
  const [editingGoal, setEditingGoal] = useState<MastermindGoal | null>(null);
  const [draft, setDraft] = useState<MastermindGoal | null>(null);
  const [newMilestoneLabel, setNewMilestoneLabel] = useState('');

  // Drag & drop state
  const [draggingGoalId, setDraggingGoalId] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);

  useEffect(() => {
    if (editingGoal) {
      setDraft(JSON.parse(JSON.stringify(editingGoal)));
      setNewMilestoneLabel('');
    } else {
      setDraft(null);
    }
  }, [editingGoal]);

  const summary = useMemo(() => {
    const total = goals.length;
    const achieved = goals.filter((g) => g.status === 'achieved').length;
    const inProgress = goals.filter((g) => g.status === 'in_progress').length;
    const byHorizon: Record<GoalHorizon, number> = { '1y': 0, '5y': 0, '10y': 0 };
    const byPillar: Record<GoalPillar, number> = {
      financial: 0,
      physical: 0,
      relationship: 0,
      religious: 0,
    };
    for (const g of goals) {
      byHorizon[g.horizon] = (byHorizon[g.horizon] || 0) + 1;
      byPillar[g.pillar] = (byPillar[g.pillar] || 0) + 1;
    }
    return { total, achieved, inProgress, byHorizon, byPillar };
  }, [goals]);

  const visibleHorizons = useMemo(
    () =>
      horizonView === 'all'
        ? GOAL_HORIZONS
        : GOAL_HORIZONS.filter((h) => h.id === horizonView),
    [horizonView]
  );

  const openNewGoalDrawer = (horizon: GoalHorizon = '1y', pillar: GoalPillar = 'financial') => {
    const nowIso = new Date().toISOString();
    setEditingGoal({
      id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: '',
      description: '',
      horizon,
      pillar,
      status: 'not_started',
      progress: 0,
      targetLabel: '',
      milestones: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  };

  const handleQuickAddSubmit = (horizon: GoalHorizon, pillar: GoalPillar) => {
    const trimmed = quickAddTitle.trim();
    if (!trimmed) {
      setQuickAddKey(null);
      return;
    }
    const nowIso = new Date().toISOString();
    const created: MastermindGoal = {
      id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      description: '',
      horizon,
      pillar,
      status: 'in_progress',
      progress: 0,
      targetLabel: '',
      milestones: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    onChangeGoals([created, ...goals], 15, `Added "${trimmed}" (+15 XP).`);
    setQuickAddTitle('');
    setQuickAddKey(null);
  };

  const handleToggleGoalAchieved = (e: React.MouseEvent, goalId: string) => {
    e.stopPropagation();
    const nowIso = new Date().toISOString();
    let becameAchieved = false;
    let targetTitle = '';

    const next = goals.map((g) => {
      if (g.id !== goalId) return g;
      targetTitle = g.title;
      const isNowAchieved = g.status !== 'achieved';
      becameAchieved = isNowAchieved;
      return {
        ...g,
        status: (isNowAchieved ? 'achieved' : 'in_progress') as GoalStatus,
        progress: isNowAchieved ? 100 : g.milestones.length ? computeGoalProgress({ ...g, status: 'in_progress' }) : Math.min(g.progress, 90),
        updatedAt: nowIso,
      };
    });

    onChangeGoals(
      next,
      becameAchieved ? 100 : 0,
      becameAchieved
        ? `🏆 Goal achieved: "${targetTitle}" (+100 XP)!`
        : `Moved "${targetTitle}" back to In Progress.`
    );
  };

  const handleDropGoal = (targetHorizon: GoalHorizon, targetPillar: GoalPillar) => {
    setDropTargetKey(null);
    if (!draggingGoalId) return;
    const dragged = goals.find((g) => g.id === draggingGoalId);
    setDraggingGoalId(null);
    if (!dragged) return;
    if (dragged.horizon === targetHorizon && dragged.pillar === targetPillar) return;

    const nowIso = new Date().toISOString();
    const next = goals.map((g) =>
      g.id === dragged.id
        ? { ...g, horizon: targetHorizon, pillar: targetPillar, updatedAt: nowIso }
        : g
    );
    const horizonLabel = GOAL_HORIZONS.find((h) => h.id === targetHorizon)?.shortLabel || targetHorizon;
    const pillarLabel = GOAL_PILLARS.find((p) => p.id === targetPillar)?.label || targetPillar;
    onChangeGoals(next, 0, `Moved "${dragged.title}" → ${horizonLabel} · ${pillarLabel}.`);
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    const title = draft.title.trim();
    if (!title) return;
    const nowIso = new Date().toISOString();
    const computedProgress = computeGoalProgress(draft);
    const finalized: MastermindGoal = {
      ...draft,
      title,
      description: draft.description.trim(),
      targetLabel: draft.targetLabel?.trim() || '',
      progress: computedProgress,
      updatedAt: nowIso,
    };

    const exists = goals.some((g) => g.id === finalized.id);
    const previous = goals.find((g) => g.id === finalized.id);
    const newlyAchieved = finalized.status === 'achieved' && previous?.status !== 'achieved';
    const next = exists
      ? goals.map((g) => (g.id === finalized.id ? finalized : g))
      : [finalized, ...goals];

    onChangeGoals(
      next,
      newlyAchieved ? 100 : 20,
      newlyAchieved
        ? `🏆 Goal achieved: "${finalized.title}" (+100 XP)!`
        : `Saved goal "${finalized.title}" (+20 XP).`
    );
    setEditingGoal(null);
  };

  const handleDeleteGoal = (goalId: string) => {
    const target = goals.find((g) => g.id === goalId);
    onChangeGoals(
      goals.filter((g) => g.id !== goalId),
      0,
      target ? `Deleted goal "${target.title}".` : 'Goal deleted.'
    );
    setEditingGoal(null);
  };

  const addDraftMilestone = () => {
    if (!draft) return;
    const label = newMilestoneLabel.trim();
    if (!label) return;
    const nextMilestone: GoalMilestone = {
      id: `gm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label,
      done: false,
    };
    const nextMilestones = [...(draft.milestones || []), nextMilestone];
    const doneCount = nextMilestones.filter((m) => m.done).length;
    setDraft({
      ...draft,
      milestones: nextMilestones,
      progress: Math.round((doneCount / nextMilestones.length) * 100),
    });
    setNewMilestoneLabel('');
  };

  const toggleDraftMilestone = (id: string) => {
    if (!draft) return;
    const nextMilestones = draft.milestones.map((m) =>
      m.id === id ? { ...m, done: !m.done } : m
    );
    const doneCount = nextMilestones.filter((m) => m.done).length;
    const pct = nextMilestones.length ? Math.round((doneCount / nextMilestones.length) * 100) : draft.progress;
    setDraft({
      ...draft,
      milestones: nextMilestones,
      progress: pct,
      status: pct === 100 ? 'achieved' : draft.status === 'achieved' ? 'in_progress' : draft.status,
    });
  };

  const updateDraftMilestoneLabel = (id: string, label: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      milestones: draft.milestones.map((m) => (m.id === id ? { ...m, label } : m)),
    });
  };

  const removeDraftMilestone = (id: string) => {
    if (!draft) return;
    const nextMilestones = draft.milestones.filter((m) => m.id !== id);
    const doneCount = nextMilestones.filter((m) => m.done).length;
    setDraft({
      ...draft,
      milestones: nextMilestones,
      progress: nextMilestones.length ? Math.round((doneCount / nextMilestones.length) * 100) : draft.progress,
    });
  };

  return (
    <div className="mm-goals-wrap">
      {/* Goals Command Header */}
      <section className="mm-panel mm-goals-hero">
        <div className="mm-goals-hero-top">
          <div>
            <div className="mm-eyebrow">
              <Target size={13} /> Life Horizon Boards
            </div>
            <h2 className="mm-serif" style={{ fontSize: '1.35rem', margin: '0.2rem 0 0.25rem' }}>
              Master Goals Blueprint
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--mm-muted)', margin: 0 }}>
              Three horizon Kanban boards across your four core pillars — click any goal to edit milestones, or drag cards across pillars &amp; timelines.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <div className="mm-stat-chip" style={{ minWidth: '84px' }}>
              <div className="mm-stat-label">Total Goals</div>
              <div className="mm-stat-val mm-mono">{summary.total}</div>
            </div>
            <div className="mm-stat-chip" style={{ minWidth: '84px' }}>
              <div className="mm-stat-label">In Progress</div>
              <div className="mm-stat-val mm-mono" style={{ color: '#8cc0ff' }}>
                {summary.inProgress}
              </div>
            </div>
            <div className="mm-stat-chip" style={{ minWidth: '84px' }}>
              <div className="mm-stat-label">Achieved</div>
              <div className="mm-stat-val mm-mono" style={{ color: 'var(--mm-emerald-glow)' }}>
                {summary.achieved}
              </div>
            </div>
            <button
              type="button"
              className="mm-btn mm-btn-gold"
              onClick={() => openNewGoalDrawer(horizonView === 'all' ? '1y' : horizonView, 'financial')}
            >
              <Plus size={14} /> New Goal
            </button>
          </div>
        </div>

        {/* Horizon Filter + Status Filter */}
        <div className="mm-goals-controls">
          <div className="mm-tabs">
            <button
              type="button"
              className={`mm-tab ${horizonView === 'all' ? 'active' : ''}`}
              onClick={() => setHorizonView('all')}
            >
              All 3 Boards
              <span className="mm-tab-count">{summary.total}</span>
            </button>
            {GOAL_HORIZONS.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`mm-tab ${horizonView === h.id ? 'active' : ''}`}
                onClick={() => setHorizonView(h.id)}
              >
                {h.shortLabel}
                <span className="mm-tab-count">{summary.byHorizon[h.id]}</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'not_started', label: 'Planned' },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'achieved', label: 'Achieved' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`mm-btn mm-btn-sm ${statusFilter === item.id ? 'mm-btn-gold' : ''}`}
                onClick={() => setStatusFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Three Separate Horizon Kanban Boards */}
      <div className="mm-horizon-stack">
        {visibleHorizons.map((horizon) => {
          const horizonGoals = goals.filter(
            (g) =>
              g.horizon === horizon.id &&
              (statusFilter === 'all' || g.status === statusFilter)
          );
          const totalInHorizon = goals.filter((g) => g.horizon === horizon.id).length;
          const achievedInHorizon = goals.filter(
            (g) => g.horizon === horizon.id && g.status === 'achieved'
          ).length;

          return (
            <section key={horizon.id} className="mm-horizon-board">
              <div className="mm-horizon-head">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <span className="mm-pill-gold mm-mono">{horizon.badge}</span>
                    <h3 className="mm-serif mm-horizon-title">{horizon.label}</h3>
                    <span className="mm-mono" style={{ fontSize: '0.76rem', color: 'var(--mm-muted)' }}>
                      {achievedInHorizon}/{totalInHorizon} achieved
                    </span>
                  </div>
                  <p className="mm-horizon-sub">{horizon.subtitle}</p>
                </div>

                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  onClick={() => openNewGoalDrawer(horizon.id, 'financial')}
                >
                  <Plus size={13} /> Add to {horizon.shortLabel}
                </button>
              </div>

              {/* 4 Pillar Columns: Financial, Physical, Relationship, Religious */}
              <div className="mm-kanban-grid">
                {GOAL_PILLARS.map((pillar) => {
                  const colKey = `${horizon.id}:${pillar.id}`;
                  const colGoals = horizonGoals.filter((g) => g.pillar === pillar.id);
                  const isQuickAdding = quickAddKey === colKey;
                  const isDropActive = dropTargetKey === colKey;

                  return (
                    <div
                      key={pillar.id}
                      className={`mm-kanban-col ${isDropActive ? 'is-drop-target' : ''}`}
                      style={{
                        ['--pillar-accent' as string]: pillar.accent,
                        ['--pillar-soft' as string]: pillar.softBg,
                        ['--pillar-border' as string]: pillar.border,
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropTargetKey !== colKey) setDropTargetKey(colKey);
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                          setDropTargetKey((curr) => (curr === colKey ? null : curr));
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropGoal(horizon.id, pillar.id);
                      }}
                    >
                      <div className="mm-kanban-col-head">
                        <div className="mm-kanban-col-title">
                          <span aria-hidden="true">{pillar.emoji}</span>
                          <span>{pillar.label}</span>
                        </div>
                        <span className="mm-kanban-col-count mm-mono">{colGoals.length}</span>
                      </div>

                      <div className="mm-kanban-cards">
                        {colGoals.map((goal) => {
                          const progress = computeGoalProgress(goal);
                          const statusMeta = GOAL_STATUS_META[goal.status];
                          const doneMilestones = (goal.milestones || []).filter((m) => m.done).length;
                          const totalMilestones = (goal.milestones || []).length;

                          return (
                            <article
                              key={goal.id}
                              draggable
                              onDragStart={(e) => {
                                setDraggingGoalId(goal.id);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', goal.id);
                              }}
                              onDragEnd={() => {
                                setDraggingGoalId(null);
                                setDropTargetKey(null);
                              }}
                              onClick={() => setEditingGoal(goal)}
                              className={`mm-goal-card ${goal.status === 'achieved' ? 'is-achieved' : ''} ${
                                draggingGoalId === goal.id ? 'is-dragging' : ''
                              }`}
                            >
                              <div className="mm-goal-card-top">
                                <button
                                  type="button"
                                  className="mm-goal-check"
                                  title={
                                    goal.status === 'achieved'
                                      ? 'Mark as In Progress'
                                      : 'Mark Goal Achieved (+100 XP)'
                                  }
                                  onClick={(e) => handleToggleGoalAchieved(e, goal.id)}
                                >
                                  {goal.status === 'achieved' ? (
                                    <CheckCircle2 size={16} color="var(--mm-emerald-glow)" />
                                  ) : (
                                    <Circle size={16} color="var(--mm-muted)" />
                                  )}
                                </button>
                                <span className="mm-goal-title">{goal.title}</span>
                                <GripVertical size={13} className="mm-goal-grip" aria-hidden="true" />
                              </div>

                              {goal.description && (
                                <p className="mm-goal-desc">{goal.description}</p>
                              )}

                              <div className="mm-goal-meta">
                                <span
                                  className="mm-goal-status-pill"
                                  style={{
                                    color: statusMeta.color,
                                    background: statusMeta.bg,
                                    borderColor: statusMeta.border,
                                  }}
                                >
                                  {statusMeta.label}
                                </span>
                                {goal.targetLabel && (
                                  <span className="mm-goal-target mm-mono">
                                    <Flag size={10} /> {goal.targetLabel}
                                  </span>
                                )}
                              </div>

                              <div className="mm-goal-progress-row">
                                <div className="mm-goal-progress-track">
                                  <div
                                    className="mm-goal-progress-fill"
                                    style={{
                                      width: `${progress}%`,
                                      background:
                                        goal.status === 'achieved'
                                          ? 'var(--mm-emerald-glow)'
                                          : pillar.accent,
                                    }}
                                  />
                                </div>
                                <span className="mm-mono mm-goal-pct">
                                  {totalMilestones > 0
                                    ? `${doneMilestones}/${totalMilestones}`
                                    : `${progress}%`}
                                </span>
                              </div>
                            </article>
                          );
                        })}

                        {colGoals.length === 0 && !isQuickAdding && (
                          <div className="mm-kanban-empty">
                            No {pillar.label.toLowerCase()} goals yet
                          </div>
                        )}
                      </div>

                      {/* Quick Inline Add or Button */}
                      {isQuickAdding ? (
                        <form
                          className="mm-kanban-quickadd"
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleQuickAddSubmit(horizon.id, pillar.id);
                          }}
                        >
                          <input
                            className="mm-input"
                            style={{ width: '100%', fontSize: '0.8rem' }}
                            placeholder={pillar.placeholder}
                            value={quickAddTitle}
                            onChange={(e) => setQuickAddTitle(e.target.value)}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setQuickAddKey(null);
                                setQuickAddTitle('');
                              }
                            }}
                          />
                          <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.4rem' }}>
                            <button type="submit" className="mm-btn mm-btn-gold mm-btn-sm" style={{ flex: 1, justifyContent: 'center' }}>
                              <Check size={12} /> Add
                            </button>
                            <button
                              type="button"
                              className="mm-btn mm-btn-sm"
                              onClick={() => {
                                const prefill = quickAddTitle.trim();
                                setQuickAddKey(null);
                                setQuickAddTitle('');
                                const nowIso = new Date().toISOString();
                                setEditingGoal({
                                  id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                  title: prefill,
                                  description: '',
                                  horizon: horizon.id,
                                  pillar: pillar.id,
                                  status: 'in_progress',
                                  progress: 0,
                                  targetLabel: '',
                                  milestones: [],
                                  createdAt: nowIso,
                                  updatedAt: nowIso,
                                });
                              }}
                              title="Open full editor with milestones & target"
                            >
                              Details
                            </button>
                            <button
                              type="button"
                              className="mm-btn mm-btn-sm"
                              onClick={() => {
                                setQuickAddKey(null);
                                setQuickAddTitle('');
                              }}
                              aria-label="Cancel"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          className="mm-kanban-add-btn"
                          onClick={() => {
                            setQuickAddKey(colKey);
                            setQuickAddTitle('');
                          }}
                        >
                          <Plus size={13} /> Add {pillar.label} goal
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Goal Editor Slide-Over Drawer */}
      {draft && (
        <div className="mm-drawer-backdrop" onClick={() => setEditingGoal(null)}>
          <div className="mm-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mm-drawer-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Sparkles size={18} color="var(--mm-gold-bright)" />
                <div>
                  <h2 className="mm-serif" style={{ fontSize: '1.12rem', margin: 0 }}>
                    {goals.some((g) => g.id === draft.id) ? 'Edit Goal' : 'Create New Goal'}
                  </h2>
                  <div style={{ fontSize: '0.74rem', color: 'var(--mm-muted)' }}>
                    {GOAL_HORIZONS.find((h) => h.id === draft.horizon)?.label} ·{' '}
                    {GOAL_PILLARS.find((p) => p.id === draft.pillar)?.label}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="mm-btn mm-btn-sm"
                onClick={() => setEditingGoal(null)}
                aria-label="Close goal editor"
              >
                <X size={15} />
              </button>
            </div>

            <div className="mm-drawer-body">
              <div className="mm-field-group">
                <label className="mm-field-label">Goal Title</label>
                <input
                  className="mm-input"
                  style={{ width: '100%' }}
                  placeholder="What do you want to achieve?"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  autoFocus
                />
              </div>

              <div className="mm-grid-2">
                <div className="mm-field-group">
                  <label className="mm-field-label">Time Horizon Board</label>
                  <select
                    className="mm-select"
                    style={{ width: '100%' }}
                    value={draft.horizon}
                    onChange={(e) => setDraft({ ...draft, horizon: e.target.value as GoalHorizon })}
                  >
                    {GOAL_HORIZONS.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mm-field-group">
                  <label className="mm-field-label">Life Pillar</label>
                  <select
                    className="mm-select"
                    style={{ width: '100%' }}
                    value={draft.pillar}
                    onChange={(e) => setDraft({ ...draft, pillar: e.target.value as GoalPillar })}
                  >
                    {GOAL_PILLARS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.emoji} {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mm-grid-2">
                <div className="mm-field-group">
                  <label className="mm-field-label">Status</label>
                  <select
                    className="mm-select"
                    style={{ width: '100%' }}
                    value={draft.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as GoalStatus;
                      setDraft({
                        ...draft,
                        status: nextStatus,
                        progress: nextStatus === 'achieved' ? 100 : draft.progress,
                      });
                    }}
                  >
                    <option value="not_started">Planned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="achieved">Achieved</option>
                  </select>
                </div>

                <div className="mm-field-group">
                  <label className="mm-field-label">Target / Metric (Optional)</label>
                  <input
                    className="mm-input"
                    style={{ width: '100%' }}
                    placeholder="e.g. £100k, 12% body fat, Dec 2027"
                    value={draft.targetLabel || ''}
                    onChange={(e) => setDraft({ ...draft, targetLabel: e.target.value })}
                  />
                </div>
              </div>

              <div className="mm-field-group">
                <label className="mm-field-label">Why It Matters / Action Plan</label>
                <textarea
                  className="mm-textarea"
                  style={{ width: '100%', minHeight: '95px', resize: 'vertical' }}
                  placeholder="Describe what success looks like, key habits, or reflections..."
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
              </div>

              {/* Progress Slider (when no milestones) */}
              {draft.milestones.length === 0 && (
                <div className="mm-field-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="mm-field-label" style={{ marginBottom: 0 }}>
                      Progress
                    </label>
                    <span className="mm-mono" style={{ fontSize: '0.82rem', color: 'var(--mm-gold-bright)' }}>
                      {computeGoalProgress(draft)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={computeGoalProgress(draft)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setDraft({
                        ...draft,
                        progress: val,
                        status: val === 100 ? 'achieved' : val > 0 ? 'in_progress' : draft.status,
                      });
                    }}
                    style={{ width: '100%', marginTop: '0.45rem', accentColor: 'var(--mm-gold)' }}
                  />
                </div>
              )}

              {/* Milestones Checklist */}
              <div className="mm-field-group" style={{ marginTop: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <label className="mm-field-label" style={{ marginBottom: 0 }}>
                    Milestones / Action Steps ({draft.milestones.filter((m) => m.done).length}/{draft.milestones.length})
                  </label>
                  {draft.milestones.length > 0 && (
                    <span className="mm-mono" style={{ fontSize: '0.76rem', color: 'var(--mm-gold-bright)' }}>
                      {computeGoalProgress(draft)}%
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '0.65rem' }}>
                  {draft.milestones.map((m) => (
                    <div key={m.id} className="mm-goal-milestone-row">
                      <input
                        type="checkbox"
                        checked={m.done}
                        onChange={() => toggleDraftMilestone(m.id)}
                        style={{ accentColor: 'var(--mm-gold)', width: '1rem', height: '1rem', cursor: 'pointer' }}
                      />
                      <input
                        className="mm-input"
                        style={{
                          flex: 1,
                          padding: '0.35rem 0.55rem',
                          fontSize: '0.82rem',
                          textDecoration: m.done ? 'line-through' : 'none',
                          color: m.done ? 'var(--mm-muted)' : 'var(--mm-parchment)',
                        }}
                        value={m.label}
                        onChange={(e) => updateDraftMilestoneLabel(m.id, e.target.value)}
                      />
                      <button
                        type="button"
                        className="mm-btn mm-btn-sm mm-btn-danger"
                        onClick={() => removeDraftMilestone(m.id)}
                        aria-label="Remove milestone"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <input
                    className="mm-input"
                    style={{ flex: 1, fontSize: '0.82rem' }}
                    placeholder="Add a milestone step..."
                    value={newMilestoneLabel}
                    onChange={(e) => setNewMilestoneLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addDraftMilestone();
                      }
                    }}
                  />
                  <button type="button" className="mm-btn mm-btn-sm" onClick={addDraftMilestone}>
                    <Plus size={13} /> Add Step
                  </button>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: '0.6rem',
                  marginTop: '1.5rem',
                  paddingTop: '1rem',
                  borderTop: '1px solid var(--mm-border)',
                }}
              >
                <button
                  type="button"
                  className="mm-btn mm-btn-gold"
                  style={{ flex: 1, justifyContent: 'center', padding: '0.68rem' }}
                  disabled={!draft.title.trim()}
                  onClick={handleSaveDraft}
                >
                  <Save size={15} /> Save Goal
                </button>
                {goals.some((g) => g.id === draft.id) && (
                  <button
                    type="button"
                    className="mm-btn mm-btn-danger"
                    onClick={() => handleDeleteGoal(draft.id)}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
