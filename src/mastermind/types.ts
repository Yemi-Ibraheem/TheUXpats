export type ProjectStatus = 'active' | 'ready' | 'monitoring' | 'blocked' | 'bin';

export function isWaitingOrBlocked(status: ProjectStatus): boolean {
  return status === 'ready' || status === 'blocked';
}

export function activateIfWaitingOrBlocked(status: ProjectStatus): ProjectStatus {
  return isWaitingOrBlocked(status) ? 'active' : status;
}

export type ProjectCategory =
  | 'software_now'
  | 'services'
  | 'side_projects'
  | 'large_later'
  | 'bin';

export type CampaignPhase = 'developing' | 'marketing';

export type RewardPresetId =
  | 'porsche-gt3'
  | 'lambo-supercar'
  | 'gwagon-luxury'
  | 'ferrari-gt'
  | 'modern-mansion'
  | 'grand-estate';

export interface QuestKPI {
  id: string;
  label: string;
  kind: 'step' | 'metric';
  done?: boolean;
  current?: number;
  target?: number;
  prefix?: string;
  unit?: string;
}

export interface ProjectMetrics {
  mrr: number;
  totalRevenue: number;
  users: number;
  currency: '£' | '$';
}

export interface MastermindProject {
  id: string;
  name: string;
  emoji: string;
  category: ProjectCategory;
  status: ProjectStatus;
  phaseMode: CampaignPhase;
  isHashirama: boolean; // Released rank title (Demon Slayer Hashira-inspired)
  summary: string;
  devGoal: string;
  marketingGoal: string;
  unlockCondition?: string;
  notionUrl?: string;
  notionPageId?: string;
  liveUrl?: string;
  rewardPreset: RewardPresetId;
  rewardLabel: string;
  customRewardImage?: string;
  ceilingTier: 'car' | 'supercar' | 'mansion' | 'estate';
  devKpis: QuestKPI[];
  marketingKpis: QuestKPI[];
  metrics: ProjectMetrics;
  focusMinutesLogged: number;
  lastTouchedAt: string;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mood: 'locked-in' | 'steady' | 'tired' | 'fired-up';
  topStrike: string;
  wins: string;
  notes: string;
  updatedAt: string;
}

export interface NotionSyncState {
  lastSyncedAt: string | null;
  lastDirection: 'pull' | 'push' | 'seed' | null;
  autoRefreshInterval: 'daily' | 'weekly' | 'manual';
  rootPageId: string;
  rootPageUrl: string;
  devKpisPageId?: string;
  devKpisPageUrl?: string;
  marketingKpisPageId?: string;
  marketingKpisPageUrl?: string;
}

export const NOTION_KPI_PAGES = {
  devId: '433b8fb3-d630-8170-b3da-f40d368cb9c8',
  devUrl: 'https://app.notion.com/p/433b8fb3d6308170b3daf40d368cb9c8',
  marketingId: '433b8fb3-d630-812d-aa24-d16f37af85fa',
  marketingUrl: 'https://app.notion.com/p/433b8fb3d630812daa24d16f37af85fa',
};

export interface MastermindData {
  schemaVersion?: number;
  activeSlotCap: number;
  projects: MastermindProject[];
  journal: JournalEntry[];
  activityLog: Record<string, number>; // YYYY-MM-DD -> XP earned
  notionSync: NotionSyncState;
  updatedAt: string;
}

export interface RewardOption {
  id: RewardPresetId;
  label: string;
  tier: 'car' | 'supercar' | 'mansion' | 'estate';
  image: string;
}

export const REWARD_OPTIONS: RewardOption[] = [
  {
    id: 'porsche-gt3',
    label: 'Porsche 911 GT3 RS',
    tier: 'car',
    image: '/rewards/porsche-gt3.jpg',
  },
  {
    id: 'ferrari-gt',
    label: 'Ferrari 296 GTB',
    tier: 'supercar',
    image: '/rewards/ferrari-gt.jpg',
  },
  {
    id: 'gwagon-luxury',
    label: 'Mercedes-AMG G63',
    tier: 'car',
    image: '/rewards/gwagon-luxury.jpg',
  },
  {
    id: 'lambo-supercar',
    label: 'Lamborghini Revuelto',
    tier: 'supercar',
    image: '/rewards/lambo-supercar.jpg',
  },
  {
    id: 'modern-mansion',
    label: 'Cliffside Glass Mansion',
    tier: 'mansion',
    image: '/rewards/modern-mansion.jpg',
  },
  {
    id: 'grand-estate',
    label: 'Grand Sovereign Estate',
    tier: 'estate',
    image: '/rewards/grand-estate.jpg',
  },
];

export const STATUS_META: Record<
  ProjectStatus,
  {
    emoji: string;
    label: string;
    rpgTag: string;
    description: string;
  }
> = {
  active: {
    emoji: '🕔',
    label: 'In Active Dev',
    rpgTag: 'Active Campaign',
    description: 'Currently forging in your main loadout',
  },
  ready: {
    emoji: '⚠',
    label: 'Waiting',
    rpgTag: 'Waiting !',
    description: 'Queued & waiting to move into an active slot',
  },
  monitoring: {
    emoji: '✅',
    label: 'Done - Monitoring',
    rpgTag: 'Live Realm',
    description: 'Shipped — running growth & marketing loop',
  },
  blocked: {
    emoji: '⛔',
    label: 'Blocked / Later',
    rpgTag: 'Locked Vault',
    description: 'Not ready to develop yet',
  },
  bin: {
    emoji: '🪦',
    label: 'Bin',
    rpgTag: 'Graveyard',
    description: 'Archived ideas',
  },
};

export const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  software_now: 'Software Now',
  services: 'Services',
  side_projects: 'Side Projects',
  large_later: 'Large Projects Later',
  bin: 'Bin',
};

export function getRewardImage(
  project: Pick<MastermindProject, 'rewardPreset' | 'customRewardImage'>
): string {
  if (project.customRewardImage && project.customRewardImage.trim()) {
    return project.customRewardImage.trim();
  }
  const found = REWARD_OPTIONS.find((r) => r.id === project.rewardPreset);
  return found ? found.image : '/rewards/porsche-gt3.jpg';
}

export interface TrackProgress {
  percent: number;
  level: number; // 0..100 (Level 100 = Max Level, averaged dynamically across all KPIs)
  levelsRemaining: number;
  completedCount: number;
  totalCount: number;
  nextStepLabel: string | null;
}

export function calculateTrackProgress(kpis: QuestKPI[] = []): TrackProgress {
  const totalCount = kpis.length;
  if (totalCount === 0) {
    return {
      percent: 0,
      level: 0,
      levelsRemaining: 100,
      completedCount: 0,
      totalCount: 0,
      nextStepLabel: null,
    };
  }

  let ratioSum = 0;
  let completedCount = 0;
  let nextStepLabel: string | null = null;

  for (const kpi of kpis) {
    if (kpi.kind === 'step') {
      const isDone = Boolean(kpi.done);
      ratioSum += isDone ? 1 : 0;
      if (isDone) completedCount += 1;
      else if (!nextStepLabel) nextStepLabel = kpi.label;
    } else {
      const target = Math.max(1, kpi.target || 1);
      const current = Math.max(0, kpi.current || 0);
      const ratio = Math.min(1, current / target);
      ratioSum += ratio;
      if (ratio >= 1) completedCount += 1;
      else if (!nextStepLabel) nextStepLabel = kpi.label;
    }
  }

  const level = Math.max(0, Math.min(100, Math.round((ratioSum / totalCount) * 100)));

  return {
    percent: level,
    level,
    levelsRemaining: 100 - level,
    completedCount,
    totalCount,
    nextStepLabel,
  };
}

export function calculateProjectDualProgress(project: MastermindProject) {
  const dev = calculateTrackProgress(project.devKpis || []);
  const marketing = calculateTrackProgress(project.marketingKpis || []);
  const activeTrack = project.phaseMode === 'marketing' ? marketing : dev;
  const combinedLevel = dev.level + marketing.level;

  return {
    dev,
    marketing,
    activeTrack,
    combinedLevel,
  };
}

export function formatMoney(amount: number, currency: '£' | '$' = '£'): string {
  if (amount >= 1000000) {
    return `${currency}${(amount / 1000000).toFixed(1)}M`;
  }
  if (amount >= 1000) {
    return `${currency}${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k`;
  }
  return `${currency}${amount.toLocaleString()}`;
}

export function daysSince(iso?: string): number {
  if (!iso) return 0;
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
