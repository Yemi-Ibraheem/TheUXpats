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

const priorityLabels = ['Do first', 'Do today', 'Check in', 'Up next', 'Unblock', 'Later'];
const byStatus = { active: 1, monitoring: 2, ready: 3, blocked: 4 };
const numeric = new Intl.NumberFormat('en-GB');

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
  if (project.status === 'blocked') {
    return {
      action: 'Identify what is blocking progress and record the next decision or dependency.',
      detail: next ? `Once unblocked: ${next.label}` : goal,
    };
  }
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
    .filter((project) => project?.id && project.name && project.status !== 'bin' && project.category !== 'bin')
    .map((project) => {
      const projectName = words(project.name);
      const matchesFocus = projectName.length > 2 && journalFocus.includes(` ${projectName} `);
      let priority = byStatus[project.status] ?? 3;
      if (project.category === 'large_later' && project.status === 'blocked') priority = 5;
      if (matchesFocus && priority <= 2) priority = 0;
      return {
        projectId: project.id,
        projectName: project.name,
        emoji: project.emoji,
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

  return { date, preparedAt: now.toISOString(), source, focus, items, completed: [] };
}
