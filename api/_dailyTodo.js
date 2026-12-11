const londonClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

export function londonBriefDay(now, overnight = false) {
  const parts = Object.fromEntries(londonClock.formatToParts(now).map(({ type, value }) => [type, value]));
  const today = `${parts.year}-${parts.month}-${parts.day}`;
  if (overnight || Number(parts.hour) >= 6) return today;
  return new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10);
}

const ACTIVE_BRIEF_STATUSES = new Set(['active', 'monitoring']);
const priorityLabels = ['Do first', 'Do today', 'Check in'];
const byStatus = { active: 1, monitoring: 2 };
const numeric = new Intl.NumberFormat('en-GB');

export function isDailyBriefProject(project) {
  return Boolean(
    project?.id &&
    project.name &&
    project.category !== 'bin' &&
    ACTIVE_BRIEF_STATUSES.has(project.status)
  );
}

function nextAction(project) {
  const marketing = project.phaseMode === 'marketing' || project.status === 'monitoring';
  const track = marketing ? project.marketingKpis : project.devKpis;
  const pending = (Array.isArray(track) ? track : []).filter((kpi) => {
    if (!kpi?.label?.trim()) return false;
    if (kpi.kind === 'step') return !kpi.done;
    return Number(kpi.target) > Number(kpi.current ?? 0);
  });
  const next = pending[0];
  const goal = (marketing ? project.marketingGoal : project.devGoal)?.trim();
  if (next?.kind === 'step') {
    return { action: next.label.trim(), detail: goal };
  }
  if (next) {
    return {
      action: `Review ${next.label.trim()} and choose one action to move it forward.`,
      detail: `${next.prefix ?? ''}${numeric.format(next.current ?? 0)} of ${next.prefix ?? ''}${numeric.format(next.target)}${next.unit ? ` ${next.unit}` : ''}`,
    };
  }
  if (project.status === 'monitoring') {
    return { action: 'Review the latest results and log any follow-up.', detail: goal };
  }
  return {
    action: 'Review the current goal and add the next concrete task to the project.',
    detail: goal,
  };
}

const words = (text) => String(text ?? '').toLocaleLowerCase('en-GB')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function buildDailyTodo(data, date, now = new Date(), source = 'saved') {
  const previousDay = new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10);
  const journal = (Array.isArray(data.journal) ? data.journal : [])
    .filter((entry) => entry?.date === date || entry?.date === previousDay)
    .sort((a, b) => b.date.localeCompare(a.date));
  const focus = journal.find((entry) => entry.topStrike?.trim())?.topStrike.trim() || '';
  const journalFocus = ` ${words(focus)} `;
  const items = (Array.isArray(data.projects) ? data.projects : [])
    .filter(isDailyBriefProject)
    .map((project) => {
      const projectName = words(project.name);
      const matchesFocus = projectName.length > 2 && journalFocus.includes(` ${projectName} `);
      let priority = byStatus[project.status];
      if (matchesFocus) priority = 0;
      return {
        projectId: project.id,
        projectName: project.name,
        emoji: project.emoji,
        status: project.status,
        priority,
        priorityLabel: priorityLabels[priority],
        lastTouchedAt: project.lastTouchedAt || '',
        ...nextAction(project),
      };
    })
    .sort((a, b) => a.priority - b.priority ||
      a.lastTouchedAt.localeCompare(b.lastTouchedAt) ||
      a.projectName.localeCompare(b.projectName))
    .map(({ lastTouchedAt: _lastTouchedAt, ...item }) => item);

  return { date, preparedAt: now.toISOString(), source, scope: 'active_live', focus, items, completed: [], dismissed: [] };
}

export function reconcileDailyTodo(brief, data, now = new Date()) {
  const dismissed = Array.isArray(brief.dismissed)
    ? [...new Set(brief.dismissed.filter((id) => typeof id === 'string' && id))]
    : [];
  const dismissedSet = new Set(dismissed);
  const fresh = buildDailyTodo(data, brief.date, now, brief.source || 'saved');
  const existingById = new Map((Array.isArray(brief.items) ? brief.items : []).map((item) => [item.projectId, item]));
  const preserveNotionText = brief.source === 'notion' || brief.source === 'partial';

  const items = fresh.items
    .filter((item) => !dismissedSet.has(item.projectId))
    .map((item) => {
      const prev = existingById.get(item.projectId);
      if (
        preserveNotionText &&
        prev &&
        prev.priority <= 2 &&
        (!prev.status || prev.status === item.status)
      ) {
        return {
          ...item,
          action: prev.action,
          detail: prev.detail,
        };
      }
      return item;
    });

  const allowedIds = new Set(items.map((item) => item.projectId));
  const completed = (Array.isArray(brief.completed) ? brief.completed : []).filter((id) => allowedIds.has(id));
  const focus = fresh.focus || brief.focus || '';

  const changed =
    brief.scope !== 'active_live' ||
    focus !== (brief.focus || '') ||
    JSON.stringify(items) !== JSON.stringify(brief.items || []) ||
    JSON.stringify(completed) !== JSON.stringify(brief.completed || []) ||
    JSON.stringify(dismissed) !== JSON.stringify(brief.dismissed || []);

  if (!changed) return { brief, changed: false };
  return {
    changed: true,
    brief: {
      ...brief,
      scope: 'active_live',
      focus,
      items,
      completed,
      dismissed,
    },
  };
}
