import { randomUUID } from 'node:crypto';
import { safeEqual, verifyAdminPassword } from './_auth.js';
import { buildDailyTodo, londonBriefDay, reconcileDailyTodo } from './_dailyTodo.js';
import { getDefaultMastermindData } from './_mastermindSeed.js';
import { getValue, insertValue, replaceVersionedValue } from './_supabase.js';
import { runNotionSync } from './notion-sync.js';

const briefKey = (date) => `mastermind_todo_${date}`;

async function prepareBrief(data, date, now, checkNotion) {
  if (checkNotion) {
    try {
      const result = await runNotionSync({
        mode: 'pull',
        rootPageId: data.notionSync?.rootPageId,
        devKpisPageId: data.notionSync?.devKpisPageId,
        marketingKpisPageId: data.notionSync?.marketingKpisPageId,
        projects: data.projects,
        signal: AbortSignal.timeout(25_000),
      });
      if (result.synced && result.projects) {
        return buildDailyTodo({ ...data, projects: result.projects }, date, now,
          result.partial ? 'partial' : 'notion');
      }
    } catch (error) {
      console.warn('Could not refresh Notion for the daily brief:', error.message);
    }
  }
  return buildDailyTodo(data, date, now);
}

function serializeBrief({ revision: _revision, scope: _scope, dismissed: _dismissed, ...brief }) {
  return brief;
}

export function createDailyTodoHandler({
  scheduled = false,
  verify = verifyAdminPassword,
  readProjects = async () => (await getValue('mastermind')) ?? getDefaultMastermindData(),
  read = getValue,
  insert = insertValue,
  replace = replaceVersionedValue,
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET' && (scheduled || req.method !== 'POST')) {
      res.setHeader('Allow', scheduled ? 'GET' : 'GET, POST');
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const now = new Date();
    const date = londonBriefDay(now, scheduled);
    const key = briefKey(date);
    try {
      const authorized = scheduled
        ? Boolean(process.env.CRON_SECRET && safeEqual(req.headers.authorization, `Bearer ${process.env.CRON_SECRET}`))
        : await verify(req.headers['x-admin-password']);
      if (!authorized) return res.status(401).json({ error: 'Unauthorized' });

      let brief = await read(key);
      if (req.method === 'GET') {
        let projectData = null;
        if (!brief) {
          projectData = await readProjects();
          const generated = await prepareBrief(projectData, date, now, scheduled);
          const candidate = { ...generated, revision: randomUUID() };
          brief = await insert(key, candidate) ? candidate : await read(key);
        }
        if (brief && !scheduled) {
          const data = projectData ?? await readProjects();
          for (let attempt = 0; attempt < 3; attempt += 1) {
            const { brief: reconciled, changed } = reconcileDailyTodo(brief, data, now);
            if (!changed) break;
            const next = { ...reconciled, revision: randomUUID() };
            if (await replace(key, brief.revision, next)) {
              brief = next;
              break;
            }
            brief = await read(key);
            if (!brief) break;
          }
        }
        if (scheduled) return res.status(200).json({ date, projects: brief.items.length, source: brief.source });
        return res.status(200).json(serializeBrief(brief));
      }

      const { date: selectedDate, projectId, done, remove } = req.body ?? {};
      const isRemove = remove === true;
      if (typeof projectId !== 'string' || (!isRemove && typeof done !== 'boolean')) {
        return res.status(400).json({ error: 'Choose a project to update.' });
      }
      if (selectedDate !== date) return res.status(409).json({ error: 'A new brief is available. Reopen To-do to load it.' });

      for (let attempt = 0; attempt < 3; attempt += 1) {
        if (!brief?.items.some((item) => item.projectId === projectId)) {
          return res.status(404).json({ error: 'This project is not in today’s brief.' });
        }
        const completed = new Set(brief.completed);
        let next;
        if (isRemove) {
          completed.delete(projectId);
          const dismissed = new Set(Array.isArray(brief.dismissed) ? brief.dismissed : []);
          dismissed.add(projectId);
          next = {
            ...brief,
            items: brief.items.filter((item) => item.projectId !== projectId),
            completed: [...completed],
            dismissed: [...dismissed],
            revision: randomUUID(),
          };
        } else {
          if (done) completed.add(projectId);
          else completed.delete(projectId);
          next = { ...brief, completed: [...completed], revision: randomUUID() };
        }
        if (await replace(key, brief.revision, next)) return res.status(200).json(serializeBrief(next));
        brief = await read(key);
      }
      return res.status(409).json({ error: 'The checklist changed. Please try again.' });
    } catch (error) {
      console.error('Could not prepare or update the Mastermind brief:', error.message);
      return res.status(500).json({ error: 'Could not load the daily brief. Please try again.' });
    }
  };
}

export default createDailyTodoHandler();
