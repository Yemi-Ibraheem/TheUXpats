import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  CalendarDays,
  Check,
  CheckSquare,
  CloudDownload,
  CloudUpload,
  Compass,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Globe,
  Hammer,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Square,
  StickyNote,
  Swords,
  Target,
  Timer,
  TrendingUp,
} from 'lucide-react';
import './Mastermind.css';
import {
  CATEGORY_LABELS,
  NOTION_KPI_PAGES,
  STATUS_META,
  activateIfWaitingOrBlocked,
  calculateProjectDualProgress,
  daysSince,
  formatMoney,
  getRewardImage,
  getTodayKey,
  isWaitingOrBlocked,
  type JournalEntry,
  type MastermindData,
  type MastermindGoal,
  type MastermindProject,
  type MastermindSection,
  type NotesWorkspaceData,
  type ProjectCategory,
  type ProjectStatus,
} from './types';
import { FocusTimerBar } from './FocusTimerBar';
import { ProjectDrawer } from './ProjectDrawer';
import { JournalDrawer } from './JournalDrawer';
import { DailyTodo } from './DailyTodo';
import { CalendarWorkspace } from './CalendarWorkspace';
import { GoalsWorkspace } from './GoalsWorkspace';
import { NotesWorkspace } from './NotesWorkspace';

const SESSION_KEY = 'uxpats_admin_pw';

type RealmTab = 'morning' | 'all' | 'vault' | 'bin';

function getMorningGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning, Captain';
  if (hour < 18) return 'Good afternoon, Captain';
  return 'Good evening, Captain';
}

function buildHeatmapDays(activityLog: Record<string, number>) {
  const days: { key: string; xp: number; level: number }[] = [];
  const today = new Date();
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const xp = activityLog[key] || 0;
    let level = 0;
    if (xp >= 200) level = 4;
    else if (xp >= 120) level = 3;
    else if (xp >= 50) level = 2;
    else if (xp > 0) level = 1;
    days.push({ key, xp, level });
  }
  return days;
}

function computeStreak(activityLog: Record<string, number>): number {
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    if ((activityLog[key] || 0) > 0) {
      streak += 1;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

function normalizeMastermindData(raw: Partial<MastermindData> | null | undefined): MastermindData {
  const safeProjects: MastermindProject[] = Array.isArray(raw?.projects)
    ? raw.projects.map((p) => ({
        ...p,
        phaseMode: p.phaseMode === 'marketing' ? 'marketing' : 'developing',
        isHashirama: Boolean(p.isHashirama),
        devGoal: p.devGoal || 'Build MVP & release publicly',
        marketingGoal: p.marketingGoal || 'Grow users & revenue',
        devKpis: Array.isArray(p.devKpis) ? p.devKpis : [],
        marketingKpis: Array.isArray(p.marketingKpis) ? p.marketingKpis : [],
        metrics: {
          mrr: p.metrics?.mrr || 0,
          totalRevenue: p.metrics?.totalRevenue || 0,
          users: p.metrics?.users || 0,
          currency: p.metrics?.currency === '$' ? '$' : '£',
        },
        focusMinutesLogged: p.focusMinutesLogged || 0,
      }))
    : [];

  const safeGoals: MastermindGoal[] = Array.isArray(raw?.goals)
    ? raw.goals.map((g) => ({
        ...g,
        horizon: g.horizon === '5y' || g.horizon === '10y' ? g.horizon : '1y',
        pillar:
          g.pillar === 'physical' || g.pillar === 'relationship' || g.pillar === 'religious'
            ? g.pillar
            : 'financial',
        status:
          g.status === 'in_progress' || g.status === 'achieved' ? g.status : 'not_started',
        progress: typeof g.progress === 'number' ? g.progress : 0,
        description: g.description || '',
        milestones: Array.isArray(g.milestones) ? g.milestones : [],
      }))
    : [];

  const safeNotesWorkspace: NotesWorkspaceData = {
    dailyScratchpads:
      raw?.notesWorkspace?.dailyScratchpads &&
      typeof raw.notesWorkspace.dailyScratchpads === 'object'
        ? raw.notesWorkspace.dailyScratchpads
        : {},
    notes: Array.isArray(raw?.notesWorkspace?.notes) ? raw.notesWorkspace.notes : [],
    todos: Array.isArray(raw?.notesWorkspace?.todos) ? raw.notesWorkspace.todos : [],
  };

  return {
    schemaVersion: raw?.schemaVersion || 2,
    activeSlotCap: raw?.activeSlotCap || 3,
    projects: safeProjects,
    journal: Array.isArray(raw?.journal) ? raw.journal : [],
    goals: safeGoals,
    notesWorkspace: safeNotesWorkspace,
    activityLog: raw?.activityLog && typeof raw.activityLog === 'object' ? raw.activityLog : {},
    notionSync: {
      lastSyncedAt: raw?.notionSync?.lastSyncedAt || null,
      lastDirection: raw?.notionSync?.lastDirection || null,
      autoRefreshInterval: raw?.notionSync?.autoRefreshInterval || 'daily',
      rootPageId: raw?.notionSync?.rootPageId || 'c45590eabe1c4121942e07b261b94f31',
      rootPageUrl:
        raw?.notionSync?.rootPageUrl ||
        'https://app.notion.com/p/Projects-c45590eabe1c4121942e07b261b94f31',
      devKpisPageId: raw?.notionSync?.devKpisPageId || NOTION_KPI_PAGES.devId,
      devKpisPageUrl: raw?.notionSync?.devKpisPageUrl || NOTION_KPI_PAGES.devUrl,
      marketingKpisPageId: raw?.notionSync?.marketingKpisPageId || NOTION_KPI_PAGES.marketingId,
      marketingKpisPageUrl: raw?.notionSync?.marketingKpisPageUrl || NOTION_KPI_PAGES.marketingUrl,
    },
    updatedAt: raw?.updatedAt || new Date().toISOString(),
  };
}

export default function Mastermind() {
  const [adminPassword, setAdminPassword] = useState<string>(
    () => sessionStorage.getItem(SESSION_KEY) || ''
  );
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(Boolean(sessionStorage.getItem(SESSION_KEY)));
  const [authError, setAuthError] = useState('');
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('reset') || new URLSearchParams(window.location.search).get('reset') || '');
  const [resetMode, setResetMode] = useState(Boolean(new URLSearchParams(window.location.hash.slice(1)).get('reset') || new URLSearchParams(window.location.search).get('reset')));
  const [resetPassword, setResetPassword] = useState('');
  const [resetPasswordVisible, setResetPasswordVisible] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const [data, setData] = useState<MastermindData | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [toast, setToast] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<MastermindSection>('general');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [realmTab, setRealmTab] = useState<RealmTab>('morning');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarStarted, setCalendarStarted] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<ProjectCategory | 'all'>('all');
  const [editingProject, setEditingProject] = useState<MastermindProject | null>(null);
  const [journalOpen, setJournalOpen] = useState(false);
  const [syncMenuOpen, setSyncMenuOpen] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [focusProjectId, setFocusProjectId] = useState<string>('cultif');
  const [persistedVersion, setPersistedVersion] = useState(0);

  const autoRefreshRan = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  const loadMastermind = useCallback(
    async (pw: string) => {
      setLoading(true);
      try {
        const res = await fetch('/api/mastermind', {
          headers: { 'x-admin-password': pw },
        });
        if (res.status === 401) {
          sessionStorage.removeItem(SESSION_KEY);
          setIsAuthenticated(false);
          setAdminPassword('');
          setLoading(false);
          return;
        }
        if (!res.ok) throw new Error('Failed to load Mastermind');
        const json = normalizeMastermindData(await res.json());
        setData(json);
        const firstActive = json.projects.find((p) => p.status === 'active');
        if (firstActive) setFocusProjectId(firstActive.id);
      } catch (err) {
        console.error(err);
        showToast('Could not connect to Mastermind database.');
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const cached = sessionStorage.getItem(SESSION_KEY);
    if (!cached) {
      setAuthChecking(false);
      return;
    }
    fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: cached }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.authenticated) {
          setAdminPassword(cached);
          setIsAuthenticated(true);
          loadMastermind(cached);
        } else {
          sessionStorage.removeItem(SESSION_KEY);
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecking(false));
  }, [loadMastermind]);

  const persistData = useCallback(
    async (next: MastermindData) => {
      setData(next);
      setSavingState('saving');
      try {
        const res = await fetch('/api/mastermind', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-password': adminPassword,
          },
          body: JSON.stringify(next),
        });
        if (!res.ok) throw new Error('Save failed');
        setPersistedVersion((v) => v + 1);
        setSavingState('saved');
        window.setTimeout(() => setSavingState('idle'), 1800);
      } catch (err) {
        console.error(err);
        setSavingState('idle');
        showToast('Failed to save changes — check server connection.');
      }
    },
    [adminPassword, showToast]
  );

  const handleNotionSync = useCallback(
    async (mode: 'pull' | 'push', silent = false) => {
      if (!data || !adminPassword) return;
      setSyncBusy(true);
      try {
        const res = await fetch('/api/notion-sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-password': adminPassword,
          },
          body: JSON.stringify({ mode, projects: data.projects }),
        });
        const result = await res.json();
        if (result.data) {
          setData(normalizeMastermindData(result.data));
          setPersistedVersion((v) => v + 1);
        }
        if (!silent) {
          showToast(result.message || 'Notion sync complete.');
        }
      } catch (err) {
        console.error(err);
        if (!silent) showToast('Notion sync request failed.');
      } finally {
        setSyncBusy(false);
      }
    },
    [adminPassword, data, showToast]
  );

  useEffect(() => {
    if (!data || autoRefreshRan.current) return;
    const cadence = data.notionSync?.autoRefreshInterval || 'daily';
    if (cadence === 'manual') return;
    const last = data.notionSync?.lastSyncedAt
      ? new Date(data.notionSync.lastSyncedAt).getTime()
      : 0;
    const thresholdMs = cadence === 'weekly' ? 7 * 86400000 : 86400000;
    if (Date.now() - last > thresholdMs) {
      autoRefreshRan.current = true;
      handleNotionSync('pull', true);
    }
  }, [data, handleNotionSync]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthChecking(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const json = await res.json();
      if (json.authenticated) {
        sessionStorage.setItem(SESSION_KEY, passwordInput);
        setAdminPassword(passwordInput);
        setIsAuthenticated(true);
        await loadMastermind(passwordInput);
      } else if (res.status >= 500) {
        setAuthError(json.error || 'Server error — check ADMIN_PASSWORD is set in Vercel.');
      } else {
        setAuthError('Invalid admin password.');
      }
    } catch {
      setAuthError('Unable to reach auth server.');
    } finally {
      setAuthChecking(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setAdminPassword('');
    setIsAuthenticated(false);
    setData(null);
  };

  const requestReset = async () => {
    setResetBusy(true);
    setResetMessage('');
    try {
      const response = await fetch('/api/password-reset', { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Request failed');
      setResetMessage(result.message);
    } catch {
      setResetMessage('Could not submit the request. Please try again.');
    } finally {
      setResetBusy(false);
    }
  };

  const submitPasswordReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setResetBusy(true);
    setResetMessage('');
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password: resetPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Reset failed.');
      setResetMode(false);
      setResetToken('');
      setResetPassword('');
      window.history.replaceState({}, '', '/mastermind');
      setResetMessage('Password updated. Sign in with your new password.');
    } catch (error) {
      setResetMessage(error instanceof Error ? error.message : 'Reset failed.');
    } finally {
      setResetBusy(false);
    }
  };

  const awardActivityXp = (
    currentLog: Record<string, number>,
    xpDelta: number
  ): Record<string, number> => {
    const today = getTodayKey();
    return {
      ...currentLog,
      [today]: (currentLog[today] || 0) + xpDelta,
    };
  };

  // Toggle a Step KPI or bump a Numeric KPI directly from the card
  const handleInlineKpiAction = (
    e: React.MouseEvent,
    projectId: string,
    kpiId: string
  ) => {
    e.stopPropagation();
    if (!data) return;
    const nowIso = new Date().toISOString();
    let unlockedHashiramaName: string | null = null;
    let activatedProjectName: string | null = null;

    const nextProjects = data.projects.map((p) => {
      if (p.id !== projectId) return p;
      const trackKey: 'devKpis' | 'marketingKpis' =
        p.phaseMode === 'marketing' ? 'marketingKpis' : 'devKpis';

      let progressed = false;
      const nextList = (p[trackKey] || []).map((k) => {
        if (k.id !== kpiId) return k;
        if (k.kind === 'step') {
          const nextDone = !k.done;
          if (nextDone) progressed = true;
          return { ...k, done: nextDone };
        }
        const target = k.target || 100;
        const step = target >= 1000 ? 100 : target >= 100 ? 10 : 1;
        progressed = true;
        return { ...k, current: (k.current || 0) + step };
      });

      const nextStatus = progressed ? activateIfWaitingOrBlocked(p.status) : p.status;
      if (nextStatus !== p.status) {
        activatedProjectName = p.name;
      }

      const updated: MastermindProject = {
        ...p,
        status: nextStatus,
        [trackKey]: nextList,
        lastTouchedAt: nowIso,
      };

      if (trackKey === 'devKpis' && !p.isHashirama) {
        const devProg = calculateProjectDualProgress(updated).dev;
        if (devProg.totalCount > 0 && devProg.percent === 100) {
          updated.isHashirama = true;
          unlockedHashiramaName = p.name;
        }
      }

      return updated;
    });

    persistData({
      ...data,
      projects: nextProjects,
      activityLog: awardActivityXp(data.activityLog || {}, 40),
    });

    if (unlockedHashiramaName) {
      showToast(
        activatedProjectName
          ? `🔥 HASHIRAMA RANK UNLOCKED! ${unlockedHashiramaName} reached 100% Dev and moved to Active!`
          : `🔥 HASHIRAMA RANK UNLOCKED! ${unlockedHashiramaName} reached 100% Dev!`
      );
    } else if (activatedProjectName) {
      showToast(`+40 XP forged! "${activatedProjectName}" moved to Active.`);
    } else {
      showToast('+40 XP forged! Progress bar updated.');
    }
  };

  // Toggle a campaign between Developing (Forge Blue) and Marketing (Ember Flame) right from the bottom pill
  const handleTogglePhaseMode = (e: React.MouseEvent, projectId: string) => {
    e.stopPropagation();
    if (!data) return;
    let toastMsg = '';
    const nextProjects = data.projects.map((p) => {
      if (p.id !== projectId) return p;
      const nextPhase = p.phaseMode === 'marketing' ? 'developing' : 'marketing';
      toastMsg = `${p.name} switched to ${nextPhase === 'marketing' ? '📣 MARKETING' : '⚒ DEVELOPING'} mode.`;
      return {
        ...p,
        phaseMode: nextPhase as 'developing' | 'marketing',
        lastTouchedAt: new Date().toISOString(),
      };
    });
    persistData({ ...data, projects: nextProjects });
    if (toastMsg) showToast(toastMsg);
  };

  const handleSaveProject = (updated: MastermindProject) => {
    if (!data) return;
    const previous = data.projects.find((p) => p.id === updated.id);
    const movedToActive = Boolean(
      previous && isWaitingOrBlocked(previous.status) && updated.status === 'active'
    );
    const nextProjects = previous
      ? data.projects.map((p) => (p.id === updated.id ? updated : p))
      : [updated, ...data.projects];

    persistData({
      ...data,
      projects: nextProjects,
      activityLog: awardActivityXp(data.activityLog || {}, 40),
    });
    setEditingProject(null);
    showToast(
      movedToActive
        ? `Saved "${updated.name}" (+40 XP) — moved to Active.`
        : `Saved "${updated.name}" (+40 XP).`
    );
  };

  const handleDeleteProject = (id: string) => {
    if (!data) return;
    persistData({
      ...data,
      projects: data.projects.filter((p) => p.id !== id),
    });
    setEditingProject(null);
    showToast('Project removed from Mastermind.');
  };

  const handleCreateNewProject = () => {
    const nowIso = new Date().toISOString();
    const fresh: MastermindProject = {
      id: `proj-${Date.now()}`,
      name: 'New Quest',
      emoji: '⚔️',
      category: 'software_now',
      status: 'ready',
      phaseMode: 'developing',
      isHashirama: false,
      summary: '',
      devGoal: 'Reference → Rough UI → Prototype → MVP → Test → Release',
      marketingGoal: 'Launch content engine & acquire first 500 users',
      rewardPreset: 'porsche-gt3',
      rewardLabel: 'Porsche 911 GT3 RS',
      ceilingTier: 'car',
      devKpis: [
        { id: `d-1-${Date.now()}`, label: 'Gather reference images', kind: 'step', done: false },
        { id: `d-2-${Date.now()}`, label: 'Design rough UI', kind: 'step', done: false },
        { id: `d-3-${Date.now()}`, label: 'Complete competitor comparisons', kind: 'step', done: false },
        { id: `d-4-${Date.now()}`, label: 'Build prototype & iterate', kind: 'step', done: false },
        { id: `d-5-${Date.now()}`, label: 'Build MVP & test', kind: 'step', done: false },
        { id: `d-6-${Date.now()}`, label: 'Release v1 (Unlock Hashirama)', kind: 'step', done: false },
      ],
      marketingKpis: [
        { id: `m-1-${Date.now()}`, label: 'Publish landing page', kind: 'step', done: false },
        { id: `m-2-${Date.now()}`, label: 'Promo clips published', kind: 'metric', current: 0, target: 20 },
        { id: `m-3-${Date.now()}`, label: 'Active users', kind: 'metric', current: 0, target: 500 },
      ],
      metrics: { mrr: 0, totalRevenue: 0, users: 0, currency: '£' },
      focusMinutesLogged: 0,
      lastTouchedAt: nowIso,
    };
    setEditingProject(fresh);
  };

  const handleStartFocusSession = useCallback(
    (projectId: string) => {
      if (!data) return;
      const targetProj = data.projects.find((p) => p.id === projectId);
      if (!targetProj || !isWaitingOrBlocked(targetProj.status)) return;
      const nowIso = new Date().toISOString();
      const nextProjects = data.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              status: 'active' as ProjectStatus,
              lastTouchedAt: nowIso,
            }
          : p
      );
      persistData({
        ...data,
        projects: nextProjects,
      });
      showToast(`Moved "${targetProj.name}" to Active — Focus Forge started!`);
    },
    [data, persistData, showToast]
  );

  const handleCompleteFocusSession = useCallback(
    (projectId: string, minutes: number) => {
      if (!data) return;
      const xp = Math.max(15, minutes * 5);
      const nowIso = new Date().toISOString();
      const targetProj = data.projects.find((p) => p.id === projectId);
      const movedToActive = Boolean(targetProj && isWaitingOrBlocked(targetProj.status));
      const nextProjects = data.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              status: activateIfWaitingOrBlocked(p.status),
              focusMinutesLogged: (p.focusMinutesLogged || 0) + minutes,
              lastTouchedAt: nowIso,
            }
          : p
      );
      persistData({
        ...data,
        projects: nextProjects,
        activityLog: awardActivityXp(data.activityLog || {}, xp),
      });
      showToast(
        movedToActive
          ? `🔥 Logged ${minutes}m on ${targetProj?.name || 'Quest'} (+${xp} XP) — moved to Active!`
          : `🔥 Logged ${minutes}m on ${targetProj?.name || 'Quest'} (+${xp} XP)!`
      );
    },
    [data, persistData, showToast]
  );

  const handleSaveJournal = (entry: JournalEntry) => {
    if (!data) return;
    const exists = data.journal.some((j) => j.date === entry.date);
    const nextJournal = exists
      ? data.journal.map((j) => (j.date === entry.date ? entry : j))
      : [entry, ...data.journal];

    persistData({
      ...data,
      journal: nextJournal,
      activityLog: awardActivityXp(data.activityLog || {}, 25),
    });
    showToast("Captain's Journal saved (+25 XP).");
  };

  const handleChangeGoals = useCallback(
    (nextGoals: MastermindGoal[], xpDelta = 0, toastMessage?: string) => {
      if (!data) return;
      persistData({
        ...data,
        goals: nextGoals,
        activityLog:
          xpDelta > 0 ? awardActivityXp(data.activityLog || {}, xpDelta) : data.activityLog || {},
      });
      if (toastMessage) showToast(toastMessage);
    },
    [data, persistData, showToast]
  );

  const handleChangeNotesWorkspace = useCallback(
    (nextWorkspace: NotesWorkspaceData, xpDelta = 0, toastMessage?: string) => {
      if (!data) return;
      persistData({
        ...data,
        notesWorkspace: nextWorkspace,
        activityLog:
          xpDelta > 0 ? awardActivityXp(data.activityLog || {}, xpDelta) : data.activityLog || {},
      });
      if (toastMessage) showToast(toastMessage);
    },
    [data, persistData, showToast]
  );

  const handleCadenceChange = (cadence: 'daily' | 'weekly' | 'manual') => {
    if (!data) return;
    persistData({
      ...data,
      notionSync: {
        ...data.notionSync,
        autoRefreshInterval: cadence,
      },
    });
    showToast(`Offline Notion refresh set to ${cadence}.`);
  };

  // Aggregated dashboard stats
  const stats = useMemo(() => {
    if (!data) {
      return {
        totalLevel: 0,
        hashiramaCount: 0,
        unblockedCount: 0,
        totalMrr: 0,
        totalRevenue: 0,
        totalUsers: 0,
        activeCount: 0,
        readyCount: 0,
        monitoringCount: 0,
        blockedCount: 0,
        binCount: 0,
        streak: 0,
        todayXp: 0,
      };
    }

    let totalLevel = 0;
    let hashiramaCount = 0;
    let unblockedCount = 0;
    let totalMrr = 0;
    let totalRevenue = 0;
    let totalUsers = 0;
    let activeCount = 0;
    let readyCount = 0;
    let monitoringCount = 0;
    let blockedCount = 0;
    let binCount = 0;

    for (const p of data.projects) {
      if (p.status !== 'bin') {
        totalLevel += calculateProjectDualProgress(p).combinedLevel;
        if (p.isHashirama) hashiramaCount += 1;
        if (p.status !== 'blocked') unblockedCount += 1;
        totalMrr += p.metrics?.mrr || 0;
        totalRevenue += p.metrics?.totalRevenue || 0;
        totalUsers += p.metrics?.users || 0;
      }
      if (p.status === 'active') activeCount += 1;
      else if (p.status === 'ready') readyCount += 1;
      else if (p.status === 'monitoring') monitoringCount += 1;
      else if (p.status === 'blocked') blockedCount += 1;
      else if (p.status === 'bin') binCount += 1;
    }

    const log = data.activityLog || {};
    return {
      totalLevel,
      hashiramaCount,
      unblockedCount,
      totalMrr,
      totalRevenue,
      totalUsers,
      activeCount,
      readyCount,
      monitoringCount,
      blockedCount,
      binCount,
      streak: computeStreak(log),
      todayXp: log[getTodayKey()] || 0,
    };
  }, [data]);

  const heatmapDays = useMemo(
    () => buildHeatmapDays(data?.activityLog || {}),
    [data?.activityLog]
  );
  const todoProjectIds = useMemo(() => new Set(data?.projects.map(({ id }) => id)), [data?.projects]);
  const activeLiveProjectIds = useMemo(
    () =>
      data
        ? new Set(
            data.projects
              .filter(
                (p) =>
                  p.category !== 'bin' &&
                  (p.status === 'active' || p.status === 'monitoring')
              )
              .map(({ id }) => id)
          )
        : null,
    [data]
  );

  // ---------- Login Gate ----------
  if (!isAuthenticated) {
    return (
      <div className="mm-root mm-login-wrap">
        <div className="mm-login-card">
          <div className="mm-crest">
            <Crown size={28} />
          </div>
          <div className="mm-eyebrow" style={{ justifyContent: 'center', marginBottom: '0.45rem' }}>
            <Shield size={12} /> Private Command Sanctum
          </div>
          <h1 className="mm-serif" style={{ fontSize: '1.9rem', marginBottom: '0.45rem' }}>
            MASTERMIND
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--mm-muted)', marginBottom: '1.75rem' }}>
            Enter your UXpats admin password to unlock your morning command center.
          </p>

          {resetMode ? (
            <form onSubmit={submitPasswordReset}>
              <div style={{ position: 'relative', marginBottom: '0.9rem' }}>
                <input type={resetPasswordVisible ? 'text' : 'password'} className="mm-input" placeholder="New password (12+ characters)" minLength={12} maxLength={256} required value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} style={{ width: '100%', textAlign: 'center', padding: '0.85rem 3rem 0.85rem 1rem', fontSize: '1rem' }} />
                <button type="button" aria-label="Hold to show new password" title="Hold to show password" onPointerDown={(e) => { e.preventDefault(); setResetPasswordVisible(true); }} onPointerUp={() => setResetPasswordVisible(false)} onPointerLeave={() => setResetPasswordVisible(false)} onPointerCancel={() => setResetPasswordVisible(false)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setResetPasswordVisible(true); } }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') setResetPasswordVisible(false); }} onBlur={() => setResetPasswordVisible(false)} style={{ position: 'absolute', right: '0.55rem', top: '50%', transform: 'translateY(-50%)', display: 'grid', placeItems: 'center', border: 0, background: 'transparent', color: 'var(--mm-muted)', padding: '0.4rem', cursor: 'pointer' }}>{resetPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
              {resetMessage && <div style={{ color: 'var(--mm-muted)', fontSize: '0.82rem', marginBottom: '0.85rem' }}>{resetMessage}</div>}
              <button type="submit" className="mm-btn mm-btn-gold" style={{ width: '100%', justifyContent: 'center', padding: '0.75rem' }} disabled={resetBusy}><Lock size={15} /> {resetBusy ? 'Updating...' : 'Set New Password'}</button>
              <button type="button" className="mm-btn" onClick={() => setResetMode(false)} style={{ width: '100%', justifyContent: 'center', marginTop: '0.65rem' }}>Back to sign in</button>
            </form>
          ) : <form onSubmit={handleLogin}>
            <div style={{ position: 'relative', marginBottom: '0.9rem' }}>
            <input
              type={passwordVisible ? 'text' : 'password'}
              className="mm-input"
              placeholder="Admin Password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              style={{
                width: '100%',
                textAlign: 'center',
                padding: '0.85rem 3rem 0.85rem 1rem',
                fontSize: '1rem',
                marginBottom: 0,
              }}
              autoFocus
            />
            <button type="button" aria-label="Hold to show password" title="Hold to show password" onPointerDown={(e) => { e.preventDefault(); setPasswordVisible(true); }} onPointerUp={() => setPasswordVisible(false)} onPointerLeave={() => setPasswordVisible(false)} onPointerCancel={() => setPasswordVisible(false)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setPasswordVisible(true); } }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') setPasswordVisible(false); }} onBlur={() => setPasswordVisible(false)} style={{ position: 'absolute', right: '0.55rem', top: '50%', transform: 'translateY(-50%)', display: 'grid', placeItems: 'center', border: 0, background: 'transparent', color: 'var(--mm-muted)', padding: '0.4rem', cursor: 'pointer' }}>{passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </div>
            {authError && (
              <div style={{ color: '#eb8a7b', fontSize: '0.82rem', marginBottom: '0.85rem' }}>
                {authError}
              </div>
            )}
            <button
              type="submit"
              className="mm-btn mm-btn-gold"
              style={{ width: '100%', justifyContent: 'center', padding: '0.75rem' }}
              disabled={authChecking}
            >
              <Lock size={15} /> {authChecking ? 'Unlocking Realm...' : 'Enter Mastermind'}
            </button>
          </form>}

          {!resetMode && <div style={{ marginTop: '0.9rem' }}>
            <button type="button" className="mm-btn" onClick={requestReset} disabled={resetBusy} style={{ width: '100%', justifyContent: 'center' }}>{resetBusy ? 'Sending...' : 'Forgot password? Send reset link'}</button>
            {resetMessage && <div role="status" style={{ color: 'var(--mm-muted)', fontSize: '0.82rem', marginTop: '0.65rem' }}>{resetMessage}</div>}
          </div>}

          <div style={{ marginTop: '1.4rem' }}>
            <Link to="/" style={{ fontSize: '0.78rem', color: 'var(--mm-dim)', textDecoration: 'none' }}>
              ← Return to The UXpats
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Quest Row Renderer ----------
  const renderProjectCard = (project: MastermindProject) => {
    const dual = calculateProjectDualProgress(project);
    const isMarketing = project.phaseMode === 'marketing';
    const activeKpis = isMarketing ? project.marketingKpis || [] : project.devKpis || [];
    const activeGoal = isMarketing ? project.marketingGoal : project.devGoal;
    const meta = STATUS_META[project.status];
    const idleDays = daysSince(project.lastTouchedAt);
    const rewardImg = getRewardImage(project);

    const badgeClass =
      project.status === 'active'
        ? 'mm-badge-active'
        : project.status === 'monitoring'
        ? 'mm-badge-monitoring'
        : project.status === 'ready'
        ? 'mm-badge-ready'
        : 'mm-badge-blocked';

    // Show next 3 uncompleted KPIs (or first 3 if all done) so morning view stays clean & actionable
    const pendingKpis = activeKpis.filter((k) =>
      k.kind === 'step' ? !k.done : (k.current || 0) < (k.target || 1)
    );
    const previewKpis = (pendingKpis.length > 0 ? pendingKpis : activeKpis).slice(0, 3);

    return (
      <motion.div
        key={project.id}
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className={`mm-quest-card status-${project.status} ${
          project.status !== 'bin' ? `phase-${project.phaseMode || 'developing'}` : ''
        }`}
        onClick={() => setEditingProject(project)}
      >
        {/* Left & Center Content */}
        <div style={{ minWidth: 0 }}>
          <div className="mm-quest-top">
            <div className="mm-quest-title-wrap">
              <span className="mm-quest-emoji">{project.emoji}</span>
              <span className="mm-quest-name">{project.name}</span>

              {/* Rank Badge: Hashirama (Released) or Silver Rookie (Pre-Release, Unblocked) */}
              {project.isHashirama ? (
                <span className="mm-hashirama-badge" title="Released Project — Hashirama Rank">
                  <Flame size={10} /> Hashirama
                </span>
              ) : (
                project.status !== 'blocked' &&
                project.status !== 'bin' && (
                  <span className="mm-rookie-badge" title="Active / Waiting Quest — Rookie Rank until Released">
                    <Shield size={10} /> Rookie
                  </span>
                )
              )}

              <span className={`mm-badge ${badgeClass}`}>
                {meta.emoji} {meta.rpgTag}
              </span>
              <span className="mm-badge mm-badge-cat">
                {CATEGORY_LABELS[project.category]}
              </span>
            </div>

            <div
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              onClick={(e) => e.stopPropagation()}
            >
              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target={project.liveUrl.startsWith('http') ? '_blank' : undefined}
                  rel="noreferrer"
                  className="mm-btn mm-btn-sm"
                  title="Open live site"
                >
                  <Globe size={12} /> Live
                </a>
              )}
              {project.notionUrl && (
                <a
                  href={project.notionUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mm-btn mm-btn-sm"
                  title="Open Notion page"
                >
                  Notion <ExternalLink size={11} />
                </a>
              )}
            </div>
          </div>

          {/* Active Track Goal */}
          <div className="mm-endgoal">
            <strong style={{ color: isMarketing ? '#ffa588' : '#8cc0ff' }}>
              {isMarketing ? 'Marketing Goal:' : 'Release Goal:'}
            </strong>{' '}
            {activeGoal}
            {project.status === 'blocked' && project.unlockCondition && (
              <span style={{ color: 'var(--mm-dim)', marginLeft: '0.5rem' }}>
                · 🔒 {project.unlockCondition}
              </span>
            )}
          </div>

          {/* RPG 0..100 Level Progress Bar for Current Mode + Secondary Track Pill */}
          <div className="mm-xp-meta">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <span
                className="mm-mono"
                style={{
                  color: isMarketing ? '#ffa588' : '#8cc0ff',
                  fontWeight: 700,
                }}
              >
                {isMarketing ? `MKT LV ${dual.marketing.level} / 100` : `DEV LV ${dual.dev.level} / 100`}
              </span>
              <span style={{ color: 'var(--mm-muted)' }}>
                · {dual.activeTrack.completedCount}/{dual.activeTrack.totalCount}{' '}
                {isMarketing ? 'marketing KPIs' : 'dev KPIs'}
              </span>
              {project.status !== 'bin' && (
                <span
                  className="mm-mono"
                  style={{
                    fontSize: '0.68rem',
                    padding: '0.1rem 0.42rem',
                    borderRadius: 6,
                    background: 'rgba(255,245,225,0.05)',
                    color: isMarketing ? '#8cc0ff' : '#ffa588',
                  }}
                >
                  {isMarketing
                    ? `Dev Lv ${dual.dev.level}/100`
                    : `Mkt Lv ${dual.marketing.level}/100`}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--mm-dim)' }}>
              {idleDays >= 3 && project.status === 'active' && (
                <span style={{ color: 'var(--mm-gold)' }}>⛺ Resting · {idleDays}d</span>
              )}
              <span
                className="mm-mono"
                style={{
                  color: dual.activeTrack.level === 100 ? 'var(--mm-emerald-glow)' : undefined,
                  fontWeight: dual.activeTrack.level === 100 ? 700 : undefined,
                }}
              >
                {dual.activeTrack.level === 100
                  ? 'MAX LV 100 ✓'
                  : `${dual.activeTrack.levelsRemaining} to Lv 100`}
              </span>
            </div>
          </div>

          <div className="mm-xp-track">
            <motion.div
              className={`mm-xp-fill ${isMarketing ? 'phase-marketing' : ''}`}
              initial={{ width: 0 }}
              animate={{ width: `${dual.activeTrack.level}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
            <div className="mm-xp-notches" />
          </div>

          {/* Inline Actionable KPI Pills (1-click step checkoff or + metric bump) */}
          {previewKpis.length > 0 && (
            <div className="mm-kpi-row">
              {previewKpis.map((kpi) =>
                kpi.kind === 'step' ? (
                  <button
                    key={kpi.id}
                    type="button"
                    className={`mm-step-pill ${kpi.done ? 'done' : ''}`}
                    title="Click to check off KPI (+40 XP)"
                    onClick={(e) => handleInlineKpiAction(e, project.id, kpi.id)}
                  >
                    {kpi.done ? <CheckSquare size={12} /> : <Square size={12} color="var(--mm-gold)" />}
                    <span>{kpi.label}</span>
                  </button>
                ) : (
                  <div key={kpi.id} className="mm-kpi-pill">
                    <span style={{ color: 'var(--mm-muted)' }}>{kpi.label}:</span>
                    <span className="mm-mono" style={{ fontWeight: 600 }}>
                      {kpi.prefix || ''}
                      {(kpi.current || 0).toLocaleString()} / {kpi.prefix || ''}
                      {(kpi.target || 0).toLocaleString()}
                      {kpi.unit ? ` ${kpi.unit}` : ''}
                    </span>
                    {project.status !== 'bin' && (
                      <button
                        type="button"
                        className="mm-kpi-bump"
                        title="Increment KPI (+40 XP)"
                        onClick={(e) => handleInlineKpiAction(e, project.id, kpi.id)}
                      >
                        +
                      </button>
                    )}
                  </div>
                )
              )}
              {activeKpis.length > 3 && (
                <span style={{ fontSize: '0.72rem', color: 'var(--mm-dim)' }}>
                  +{activeKpis.length - 3} more KPIs
                </span>
              )}
            </div>
          )}

          {/* Bottom Strip: DEVELOPING / MARKETING Mode Pill + Timer + Revenue Metrics */}
          {project.status !== 'bin' && (
            <div className="mm-card-footer" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`mm-phase-pill ${isMarketing ? 'marketing' : 'developing'}`}
                  title="Click to switch between Developing and Marketing mode"
                  onClick={(e) => handleTogglePhaseMode(e, project.id)}
                >
                  {isMarketing ? <Megaphone size={12} /> : <Hammer size={12} />}
                  {isMarketing ? 'Marketing' : 'Developing'}
                </button>

                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  title="Load project into Focus Forge Timer"
                  onClick={() => {
                    setFocusProjectId(project.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    showToast(`Loaded "${project.name}" into Focus Forge Timer.`);
                  }}
                >
                  <Timer size={12} color="var(--mm-lavender)" />
                  <span className="mm-mono">
                    {project.focusMinutesLogged > 0 ? `${project.focusMinutesLogged}m` : 'Timer'}
                  </span>
                </button>
              </div>

              {(project.metrics.mrr > 0 ||
                project.metrics.totalRevenue > 0 ||
                project.metrics.users > 0) && (
                <div
                  className="mm-kpi-pill"
                  style={{
                    borderColor: 'rgba(217, 164, 65, 0.3)',
                    background: 'rgba(217, 164, 65, 0.08)',
                  }}
                >
                  <TrendingUp size={12} color="var(--mm-gold-bright)" />
                  <span className="mm-mono" style={{ color: 'var(--mm-gold-bright)' }}>
                    {formatMoney(project.metrics.mrr, project.metrics.currency)}/mo
                  </span>
                  {project.metrics.totalRevenue > 0 && (
                    <span className="mm-mono" style={{ color: 'var(--mm-muted)' }}>
                      · {formatMoney(project.metrics.totalRevenue, project.metrics.currency)} rev
                    </span>
                  )}
                  {project.metrics.users > 0 && (
                    <span className="mm-mono" style={{ color: 'var(--mm-emerald-glow)' }}>
                      · {project.metrics.users.toLocaleString()} users
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right End: Motivational Reward Thumbnail (88x88px, strictly <= 100x100px) */}
        <div className="mm-reward-box" title={`End-Goal Reward: ${project.rewardLabel}`}>
          <div className={`mm-reward-frame tier-${project.ceilingTier}`}>
            <img
              src={rewardImg}
              alt={project.rewardLabel}
              className="mm-reward-img"
              loading="lazy"
            />
          </div>
          <span className="mm-reward-caption">{project.rewardLabel}</span>
        </div>
      </motion.div>
    );
  };

  const activeProjects = data?.projects.filter((p) => p.status === 'active') || [];
  const monitoringProjects = data?.projects.filter((p) => p.status === 'monitoring') || [];
  const readyProjects = data?.projects.filter((p) => p.status === 'ready') || [];
  const blockedProjects = data?.projects.filter((p) => p.status === 'blocked') || [];
  const binProjects = data?.projects.filter((p) => p.status === 'bin') || [];

  const statusFilteredProjects =
    statusFilter === 'all'
      ? []
      : data?.projects.filter((p) => p.status === statusFilter) || [];

  const allFilteredProjects =
    data?.projects.filter((p) => {
      if (p.status === 'bin') return false;
      if (categoryFilter === 'all') return true;
      return p.category === categoryFilter;
    }) || [];

  const todayKey = getTodayKey();
  const todayJournal = data?.journal.find((j) => j.date === todayKey);
  const goalsCount = data?.goals?.length || 0;
  const todayOpenTodosCount = (data?.notesWorkspace?.todos || []).filter(
    (t) => t.date === todayKey && !t.done
  ).length;

  const navItems: {
    id: MastermindSection;
    label: string;
    subtitle: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    {
      id: 'general',
      label: 'General',
      subtitle: 'Quests & Command',
      icon: LayoutDashboard,
      badge: stats.activeCount,
    },
    {
      id: 'goals',
      label: 'Goals',
      subtitle: '1y · 5y · 10y Boards',
      icon: Target,
      badge: goalsCount,
    },
    {
      id: 'notes',
      label: 'Notes',
      subtitle: 'Daily Notes & To-Do',
      icon: StickyNote,
      badge: todayOpenTodosCount,
    },
  ];

  return (
    <div className="mm-root">
      <div className={`mm-shell mm-workspace-shell ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
        {/* Left Navigation Tab Rail */}
        <aside className="mm-sidebar" aria-label="Mastermind sections">
          <div className="mm-sidebar-head">
            {!sidebarCollapsed && (
              <span className="mm-eyebrow" style={{ letterSpacing: '0.14em' }}>
                <Compass size={12} /> Command Deck
              </span>
            )}
            <button
              type="button"
              className="mm-icon-btn mm-sidebar-toggle"
              onClick={() => setSidebarCollapsed((c) => !c)}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
          </div>

          <nav className="mm-sidebar-nav" role="tablist" aria-orientation="vertical">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id && !calendarOpen;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  title={sidebarCollapsed ? `${item.label} — ${item.subtitle}` : undefined}
                  className={`mm-nav-item ${isActive ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveSection(item.id);
                    if (calendarOpen) setCalendarOpen(false);
                  }}
                >
                  <span className="mm-nav-icon">
                    <Icon size={17} />
                  </span>
                  {!sidebarCollapsed && (
                    <span className="mm-nav-copy">
                      <span className="mm-nav-label">{item.label}</span>
                      <span className="mm-nav-sub">{item.subtitle}</span>
                    </span>
                  )}
                  {!sidebarCollapsed && typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="mm-nav-badge mm-mono">{item.badge}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {!sidebarCollapsed && (
            <div className="mm-sidebar-foot">
              <div className="mm-sidebar-foot-label">
                <Sparkles size={11} color="var(--mm-gold)" /> Expandable Deck
              </div>
              <p className="mm-sidebar-foot-copy">
                More Mastermind realms can be slotted right into this rail.
              </p>
            </div>
          )}
        </aside>

        {/* Right Main Content Column */}
        <div className="mm-main-column">
          {/* Top Command Header */}
          <header className="mm-topbar">
          <div className="mm-brand-block">
            <div className="mm-brand-icon">
              <Crown size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                <h1 className="mm-serif mm-title">MASTERMIND</h1>
                <span className="mm-pill-gold mm-mono">
                  <Sparkles size={11} /> TOTAL LV {stats.totalLevel}
                </span>
                <span
                  className="mm-hashirama-badge"
                  title="Released Hashirama projects out of total non-blocked projects"
                >
                  <Flame size={10} /> {stats.hashiramaCount}/{stats.unblockedCount} Hashirama
                </span>
                <span className="mm-pill-emerald mm-mono">
                  <Swords size={11} /> {stats.activeCount}/{data?.activeSlotCap || 3} ACTIVE
                </span>
                {savingState === 'saving' && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--mm-gold)' }}>Saving...</span>
                )}
                {savingState === 'saved' && (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--mm-emerald-glow)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <Check size={12} /> Saved
                  </span>
                )}
              </div>
              <div className="mm-subtitle">
                <span>{getMorningGreeting()}</span>
                {todayJournal?.topStrike && (
                  <span>
                    · <strong style={{ color: 'var(--mm-gold-bright)' }}>Today&apos;s Strike:</strong>{' '}
                    {todayJournal.topStrike}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Treasury & Metrics Rollup */}
          <div className="mm-header-stats">
            <div className="mm-stat-chip">
              <div className="mm-stat-label">Treasury MRR</div>
              <div className="mm-stat-val mm-mono" style={{ color: 'var(--mm-gold-bright)' }}>
                {formatMoney(stats.totalMrr, '£')}/mo
              </div>
            </div>
            <div className="mm-stat-chip">
              <div className="mm-stat-label">Total Revenue</div>
              <div className="mm-stat-val mm-mono">{formatMoney(stats.totalRevenue, '£')}</div>
            </div>
            <div className="mm-stat-chip">
              <div className="mm-stat-label">Users / Clients</div>
              <div className="mm-stat-val mm-mono" style={{ color: 'var(--mm-emerald-glow)' }}>
                {stats.totalUsers.toLocaleString()}
              </div>
            </div>
            <div className="mm-stat-chip">
              <div className="mm-stat-label">Streak</div>
              <div className="mm-stat-val mm-mono">
                <Flame size={13} style={{ display: 'inline', color: 'var(--mm-gold)', marginRight: 3 }} />
                {stats.streak}d
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="mm-actions" style={{ position: 'relative' }}>
            <button type="button" className="mm-btn" onClick={() => setJournalOpen(true)}>
              <BookOpen size={14} color="var(--mm-gold-bright)" /> Journal
            </button>
            <DailyTodo
              password={adminPassword}
              canAutoOpen={!journalOpen && !editingProject && !syncMenuOpen}
              projectIds={todoProjectIds}
              activeLiveProjectIds={activeLiveProjectIds}
              syncVersion={persistedVersion}
              onOpenProject={(id) => setEditingProject(data?.projects.find((project) => project.id === id) ?? null)}
            />
            <button
              type="button"
              className={`mm-btn${calendarOpen ? ' mm-todo-trigger' : ''}`}
              aria-pressed={calendarOpen}
              onClick={() => {
                setCalendarStarted(true);
                setCalendarOpen((open) => !open);
              }}
            >
              <CalendarDays size={15} aria-hidden="true" /> Calendar
            </button>

            <button type="button" className="mm-btn" onClick={() => setSyncMenuOpen((v) => !v)}>
              <RefreshCw size={14} className={syncBusy ? 'mm-spin' : ''} /> Notion Sync
            </button>

            <button type="button" className="mm-btn mm-btn-gold" onClick={handleCreateNewProject}>
              <Plus size={14} /> New Quest
            </button>

            <Link to="/admin" className="mm-btn" title="Switch to UXpats CMS Admin">
              <SlidersHorizontal size={14} /> CMS
            </Link>

            <button
              type="button"
              className="mm-btn"
              onClick={handleLogout}
              title="Lock Mastermind"
              aria-label="Lock Mastermind"
            >
              <LogOut size={14} />
            </button>

            {/* Notion Sync Popover */}
            {syncMenuOpen && data && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 10px)',
                  right: 0,
                  width: '320px',
                  zIndex: 120,
                  background: '#1c1814',
                  border: '1px solid var(--mm-border-strong)',
                  borderRadius: '14px',
                  padding: '1rem',
                  boxShadow: '0 20px 50px rgba(0,0,0,0.7)',
                }}
              >
                <div className="mm-eyebrow" style={{ marginBottom: '0.5rem' }}>
                  Notion Bridge (Mastermind = Primary)
                </div>
                <p
                  style={{
                    fontSize: '0.76rem',
                    color: 'var(--mm-muted)',
                    marginBottom: '0.85rem',
                    lineHeight: 1.45,
                  }}
                >
                  Push status updates back to Notion in reverse, or pull offline Notion edits on a
                  daily/weekly rhythm.
                </p>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    marginBottom: '0.85rem',
                  }}
                >
                  <button
                    type="button"
                    className="mm-btn mm-btn-gold"
                    style={{ justifyContent: 'center' }}
                    disabled={syncBusy}
                    onClick={() => handleNotionSync('push')}
                  >
                    <CloudUpload size={14} /> Push Updates to Notion
                  </button>
                  <button
                    type="button"
                    className="mm-btn mm-btn-emerald"
                    style={{ justifyContent: 'center' }}
                    disabled={syncBusy}
                    onClick={() => handleNotionSync('pull')}
                  >
                    <CloudDownload size={14} /> Pull Offline Notion Edits
                  </button>
                </div>

                <div style={{ marginBottom: '0.75rem' }}>
                  <label className="mm-field-label">Auto-Refresh Offline Notion</label>
                  <select
                    className="mm-select"
                    style={{ width: '100%' }}
                    value={data.notionSync?.autoRefreshInterval || 'daily'}
                    onChange={(e) =>
                      handleCadenceChange(e.target.value as 'daily' | 'weekly' | 'manual')
                    }
                  >
                    <option value="daily">Daily Check (Recommended)</option>
                    <option value="weekly">Weekly Check</option>
                    <option value="manual">Manual Only</option>
                  </select>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.4rem',
                    fontSize: '0.73rem',
                    color: 'var(--mm-dim)',
                    paddingTop: '0.6rem',
                    borderTop: '1px solid rgba(255,240,200,0.08)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>
                      Last sync:{' '}
                      {data.notionSync?.lastSyncedAt
                        ? new Date(data.notionSync.lastSyncedAt).toLocaleDateString()
                        : 'Never'}
                    </span>
                    <a
                      href={
                        data.notionSync?.rootPageUrl ||
                        'https://app.notion.com/p/Projects-c45590eabe1c4121942e07b261b94f31'
                      }
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: 'var(--mm-gold-bright)', textDecoration: 'none' }}
                    >
                      Projects Board ↗
                    </a>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <a
                      href={data.notionSync?.devKpisPageUrl || NOTION_KPI_PAGES.devUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: '#8cc0ff', textDecoration: 'none' }}
                    >
                      ⚒️ KPIs Development ↗
                    </a>
                    <a
                      href={data.notionSync?.marketingKpisPageUrl || NOTION_KPI_PAGES.marketingUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: '#ffa588', textDecoration: 'none' }}
                    >
                      📣 KPIs Marketing ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>

        {calendarStarted && data && <CalendarWorkspace active={calendarOpen} projects={data.projects} />}
        <div hidden={calendarOpen && Boolean(data)}>
        {loading || !data ? (
          <div className="mm-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
            <div className="mm-serif" style={{ fontSize: '1.2rem', color: 'var(--mm-gold-bright)' }}>
              Summoning your quests...
            </div>
          </div>
        ) : activeSection === 'goals' ? (
          <GoalsWorkspace goals={data.goals || []} onChangeGoals={handleChangeGoals} />
        ) : activeSection === 'notes' ? (
          <NotesWorkspace
            workspace={
              data.notesWorkspace || { dailyScratchpads: {}, notes: [], todos: [] }
            }
            onChangeWorkspace={handleChangeNotesWorkspace}
          />
        ) : (
          <>
            {/* Compact Morning Strip: Focus Timer + 12-Week Momentum Heatmap */}
            <section className="mm-morning-strip">
              <FocusTimerBar
                projects={data.projects}
                selectedProjectId={focusProjectId}
                onSelectProject={setFocusProjectId}
                onStartSession={handleStartFocusSession}
                onCompleteSession={handleCompleteFocusSession}
              />

              <div className="mm-panel">
                <div className="mm-panel-head">
                  <span className="mm-eyebrow">
                    <Flame size={13} /> 12-Week Momentum Heatmap
                  </span>
                  <span className="mm-mono" style={{ fontSize: '0.76rem', color: 'var(--mm-gold-bright)' }}>
                    +{stats.todayXp} XP today
                  </span>
                </div>
                <div className="mm-heatmap-grid">
                  {heatmapDays.map((day) => (
                    <div
                      key={day.key}
                      className={`mm-heat-cell ${day.level ? `l${day.level}` : ''}`}
                      title={`${day.key}: ${day.xp} XP`}
                    />
                  ))}
                </div>
                <div
                  style={{
                    marginTop: '0.5rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.71rem',
                    color: 'var(--mm-dim)',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                  }}
                >
                  <span>
                    <strong style={{ color: '#8cc0ff' }}>■ Blue Border = Developing</strong> ·{' '}
                    <strong style={{ color: '#ffa588' }}>■ Flame Border = Marketing</strong>
                  </span>
                  <span>84 days</span>
                </div>
              </div>
            </section>

            {/* Realm Tabs + Legend */}
            <div className="mm-toolbar">
              <div className="mm-tabs">
                <button
                  type="button"
                  className={`mm-tab ${realmTab === 'morning' && statusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setRealmTab('morning');
                    setStatusFilter('all');
                  }}
                >
                  <Compass size={14} /> Morning View
                  <span className="mm-tab-count">
                    {stats.activeCount + stats.monitoringCount + stats.readyCount}
                  </span>
                </button>
                <button
                  type="button"
                  className={`mm-tab ${realmTab === 'all' && statusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setRealmTab('all');
                    setStatusFilter('all');
                  }}
                >
                  All Realms
                  <span className="mm-tab-count">{data.projects.length - stats.binCount}</span>
                </button>
                <button
                  type="button"
                  className={`mm-tab ${realmTab === 'vault' && statusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setRealmTab('vault');
                    setStatusFilter('all');
                  }}
                >
                  ⛔ Locked Vault
                  <span className="mm-tab-count">{stats.blockedCount}</span>
                </button>
                <button
                  type="button"
                  className={`mm-tab ${realmTab === 'bin' && statusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setRealmTab('bin');
                    setStatusFilter('all');
                  }}
                >
                  🪦 Graveyard
                  <span className="mm-tab-count">{stats.binCount}</span>
                </button>
              </div>

              {/* Clickable Status Filter Pills: Active, Live, Waiting, Blocked */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                {(
                  [
                    { key: 'all', label: 'All Statuses', count: data.projects.length - stats.binCount },
                    { key: 'active', label: '🕔 Active', count: stats.activeCount },
                    { key: 'monitoring', label: '✅ Live', count: stats.monitoringCount },
                    { key: 'ready', label: '⚠ Waiting', count: stats.readyCount },
                    { key: 'blocked', label: '⛔ Blocked', count: stats.blockedCount },
                  ] as const
                ).map((pill) => {
                  const isSelected = statusFilter === pill.key;
                  return (
                    <button
                      key={pill.key}
                      type="button"
                      className={`mm-btn mm-btn-sm ${isSelected ? 'mm-btn-gold' : ''}`}
                      onClick={() =>
                        setStatusFilter((curr) =>
                          pill.key === 'all' || curr === pill.key ? 'all' : pill.key
                        )
                      }
                    >
                      <span>{pill.label}</span>
                      <span className="mm-mono" style={{ opacity: 0.85 }}>
                        ({pill.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {statusFilter === 'all' && realmTab === 'all' && (
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                {(['all', 'software_now', 'services', 'side_projects', 'large_later'] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`mm-btn mm-btn-sm ${categoryFilter === cat ? 'mm-btn-gold' : ''}`}
                      onClick={() => setCategoryFilter(cat)}
                    >
                      {cat === 'all' ? 'All Categories' : CATEGORY_LABELS[cat]}
                    </button>
                  )
                )}
              </div>
            )}

            {/* Status-Filtered View */}
            {statusFilter !== 'all' && (
              <>
                <div className="mm-group-header">
                  <div className="mm-group-title mm-serif">
                    <span>{STATUS_META[statusFilter].emoji}</span>
                    {statusFilter === 'active'
                      ? 'Active Campaigns'
                      : statusFilter === 'monitoring'
                      ? 'Live Realms — Released & Monitoring'
                      : statusFilter === 'ready'
                      ? 'Waiting Quests'
                      : 'Blocked / Locked Vault'}
                  </div>
                  <button
                    type="button"
                    className="mm-btn mm-btn-sm"
                    onClick={() => setStatusFilter('all')}
                  >
                    Clear Filter
                  </button>
                </div>
                <div className="mm-project-list">
                  {statusFilteredProjects.map(renderProjectCard)}
                </div>
              </>
            )}

            {/* Main Project Lists */}
            {statusFilter === 'all' && realmTab === 'morning' && (
              <>
                <div className="mm-group-header">
                  <div className="mm-group-title mm-serif">
                    <span>🕔</span> Active Campaigns
                  </div>
                  <span style={{ fontSize: '0.76rem', color: 'var(--mm-gold-bright)' }}>
                    Check off KPIs inline or click any card to manage Dev &amp; Marketing questlines
                  </span>
                </div>
                <div className="mm-project-list">{activeProjects.map(renderProjectCard)}</div>

                {monitoringProjects.length > 0 && (
                  <>
                    <div className="mm-group-header">
                      <div className="mm-group-title mm-serif">
                        <span>✅</span> Live Realms — Released &amp; Monitoring
                      </div>
                      <span style={{ fontSize: '0.76rem', color: '#ffa588' }}>
                        Released · Leveling up Marketing Quests, users &amp; revenue
                      </span>
                    </div>
                    <div className="mm-project-list">{monitoringProjects.map(renderProjectCard)}</div>
                  </>
                )}

                {readyProjects.length > 0 && (
                  <>
                    <div className="mm-group-header">
                      <div className="mm-group-title mm-serif">
                        <span>⚠</span> Quest Board — Waiting
                      </div>
                      <span style={{ fontSize: '0.76rem', color: 'var(--mm-muted)' }}>
                        Waiting next · Tailored Dev &amp; Marketing KPIs loaded from Notion
                      </span>
                    </div>
                    <div className="mm-project-list">{readyProjects.map(renderProjectCard)}</div>
                  </>
                )}
              </>
            )}

            {statusFilter === 'all' && realmTab === 'all' && (
              <div className="mm-project-list">{allFilteredProjects.map(renderProjectCard)}</div>
            )}

            {statusFilter === 'all' && realmTab === 'vault' && (
              <>
                <div className="mm-group-header">
                  <div className="mm-group-title mm-serif">
                    <span>⛔</span> The Locked Vault — Future &amp; Endgame Quests
                  </div>
                  <span style={{ fontSize: '0.76rem', color: 'var(--mm-muted)' }}>
                    All seeded with custom Notion KPIs — ready whenever you unlock them
                  </span>
                </div>
                <div className="mm-project-list">{blockedProjects.map(renderProjectCard)}</div>
              </>
            )}

            {statusFilter === 'all' && realmTab === 'bin' && (
              <>
                <div className="mm-group-header">
                  <div className="mm-group-title mm-serif">
                    <span>🪦</span> The Graveyard (Notion Bin)
                  </div>
                </div>
                <div className="mm-project-list">{binProjects.map(renderProjectCard)}</div>
              </>
            )}
          </>
        )}
        </div>
        </div>
      </div>

      {/* Slide-Over Project Quest Scroll Editor */}
      <ProjectDrawer
        project={editingProject}
        onClose={() => setEditingProject(null)}
        onSave={handleSaveProject}
        onDelete={handleDeleteProject}
        onStartFocus={(id) => {
          setFocusProjectId(id);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Slide-Over Daily Journal */}
      <JournalDrawer
        open={journalOpen}
        entries={data?.journal || []}
        onClose={() => setJournalOpen(false)}
        onSaveEntry={handleSaveJournal}
      />

      {/* Live Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="mm-toast"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
          >
            <Sparkles size={15} color="var(--mm-gold-bright)" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
