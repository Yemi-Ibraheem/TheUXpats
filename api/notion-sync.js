import mongoose from 'mongoose';
import {
  getDefaultMastermindData,
  createDefaultSoftwareDevKpis,
  createDefaultMarketingKpis,
} from './_mastermindSeed.js';

const DEFAULT_ROOT_PAGE_ID = 'c45590eabe1c4121942e07b261b94f31';
const DEFAULT_DEV_KPIS_PAGE_ID = '433b8fb3-d630-8170-b3da-f40d368cb9c8';
const DEFAULT_MKT_KPIS_PAGE_ID = '433b8fb3-d630-812d-aa24-d16f37af85fa';

let cachedDb = null;

async function connectToDatabase() {
  if (cachedDb && mongoose.connection.readyState === 1) {
    return cachedDb;
  }
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not set.');
  }
  await mongoose.connect(uri, { dbName: 'uxpats' });
  cachedDb = mongoose.connection;
  return cachedDb;
}

const mastermindSchema = new mongoose.Schema({}, { strict: false });
const Mastermind =
  mongoose.models.Mastermind || mongoose.model('Mastermind', mastermindSchema);

const STATUS_TO_EMOJI = {
  active: '🕔',
  ready: '⚠',
  monitoring: '✅',
  blocked: '⛔',
  bin: '',
};

function verifyAdmin(req) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) return false;
  const headerPassword = req.headers['x-admin-password'];
  return typeof headerPassword === 'string' && headerPassword === adminPassword;
}

function parseNotionTitleAndStatus(rawTitle, category) {
  const trimmed = (rawTitle || '').trim();
  let status = category === 'bin' ? 'bin' : 'ready';
  if (trimmed.includes('🕔')) status = 'active';
  else if (trimmed.includes('✅')) status = 'monitoring';
  else if (trimmed.includes('⛔')) status = 'blocked';
  else if (trimmed.includes('⚠')) status = 'ready';

  const cleanName = trimmed
    .replace(/[🕔✅⛔⚠]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return { cleanName: cleanName || trimmed, status };
}

function normalizeNotionId(id) {
  return (id || '').replace(/-/g, '').toLowerCase();
}

function formatUuid(id) {
  const clean = normalizeNotionId(id);
  if (clean.length !== 32) return id;
  return `${clean.slice(0, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}-${clean.slice(16, 20)}-${clean.slice(20)}`;
}

function headingToCategory(text) {
  const lower = (text || '').toLowerCase().trim();
  if (lower.includes('software')) return 'software_now';
  if (lower.includes('service')) return 'services';
  if (lower.includes('side')) return 'side_projects';
  if (lower.includes('large')) return 'large_later';
  if (lower.includes('bin')) return 'bin';
  return null;
}

function normalizeProjectKey(name) {
  return (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

async function fetchAllChildBlocks(pageId, headers) {
  const all = [];
  let cursor = undefined;
  let guard = 0;

  while (guard < 10) {
    guard += 1;
    const url = new URL(`https://api.notion.com/v1/blocks/${formatUuid(pageId)}/children`);
    url.searchParams.set('page_size', '100');
    if (cursor) url.searchParams.set('start_cursor', cursor);

    const resp = await fetch(url.toString(), { headers });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Notion blocks fetch failed (${resp.status}): ${errText.slice(0, 120)}`);
    }
    const data = await resp.json();
    all.push(...(data.results || []));
    if (!data.has_more || !data.next_cursor) break;
    cursor = data.next_cursor;
  }

  return all;
}

function parseKpiTodoLine(rawText, checked, prefixId, idx) {
  const text = (rawText || '').trim();
  // Match optional metric suffix: "Label [£250/£5000]" or "Label [20/500]"
  const metricMatch = text.match(/^(.*?)\s*\[\s*([£$€]?)(\d+(?:\.\d+)?)\s*\/\s*([£$€]?)(\d+(?:\.\d+)?)\s*\]\s*$/);
  if (metricMatch) {
    const label = metricMatch[1].trim() || text;
    const prefix = metricMatch[2] || metricMatch[4] || '';
    const parsedCurrent = Number(metricMatch[3]) || 0;
    const target = Math.max(1, Number(metricMatch[5]) || 1);
    const current = checked ? Math.max(parsedCurrent, target) : parsedCurrent;
    return {
      id: `${prefixId}-${idx + 1}`,
      label,
      kind: 'metric',
      current,
      target,
      prefix,
      unit: '',
    };
  }

  return {
    id: `${prefixId}-${idx + 1}`,
    label: text,
    kind: 'step',
    done: Boolean(checked),
  };
}

function formatKpiToTodoBlock(kpi) {
  if (kpi.kind === 'metric') {
    const pfx = kpi.prefix || '';
    const cur = kpi.current || 0;
    const tgt = kpi.target || 1;
    return {
      object: 'block',
      type: 'to_do',
      to_do: {
        rich_text: [
          {
            type: 'text',
            text: { content: `${kpi.label} [${pfx}${cur}/${pfx}${tgt}]` },
          },
        ],
        checked: cur >= tgt,
      },
    };
  }

  return {
    object: 'block',
    type: 'to_do',
    to_do: {
      rich_text: [{ type: 'text', text: { content: kpi.label || 'Untitled KPI' } }],
      checked: Boolean(kpi.done),
    },
  };
}

async function pullKpiChecklistPage(pageId, trackField, projects, headers) {
  const blocks = await fetchAllChildBlocks(pageId, headers);
  const byKey = new Map();
  for (const p of projects) {
    byKey.set(normalizeProjectKey(p.name), p);
  }

  let activeProject = null;
  const collected = new Map(); // projectId -> QuestKPI[]

  for (const block of blocks) {
    if (block.type === 'heading_1' || block.type === 'heading_2' || block.type === 'heading_3') {
      const rich = block[block.type]?.rich_text || [];
      const headingText = rich.map((r) => r.plain_text).join('').trim();
      activeProject = byKey.get(normalizeProjectKey(headingText)) || null;
      if (activeProject && !collected.has(activeProject.id)) {
        collected.set(activeProject.id, []);
      }
      continue;
    }

    if (block.type === 'to_do' && activeProject) {
      const rich = block.to_do?.rich_text || [];
      const text = rich.map((r) => r.plain_text).join('').trim();
      if (!text) continue;
      const list = collected.get(activeProject.id) || [];
      const prefixId = `${trackField === 'devKpis' ? 'nd' : 'nm'}-${activeProject.id.slice(0, 6)}`;
      list.push(parseKpiTodoLine(text, block.to_do?.checked, prefixId, list.length));
      collected.set(activeProject.id, list);
    }
  }

  let updatedProjects = 0;
  for (const [projId, newKpis] of collected.entries()) {
    const proj = projects.find((p) => p.id === projId);
    if (!proj) continue;
    proj[trackField] = newKpis;
    if (trackField === 'devKpis' && newKpis.length > 0) {
      const allDone = newKpis.every((k) =>
        k.kind === 'step' ? Boolean(k.done) : (k.current || 0) >= (k.target || 1)
      );
      if (allDone) proj.isHashirama = true;
    }
    updatedProjects += 1;
  }

  return updatedProjects;
}

async function runInBatches(items, batchSize, worker) {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(worker));
    results.push(...batchResults);
  }
  return results;
}

function serializeDesiredKpi(kpi) {
  if (kpi.kind === 'metric') {
    const pfx = kpi.prefix || '';
    const cur = kpi.current || 0;
    const tgt = kpi.target || 1;
    return {
      text: `${kpi.label} [${pfx}${cur}/${pfx}${tgt}]`,
      checked: cur >= tgt,
    };
  }
  return {
    text: kpi.label || 'Untitled KPI',
    checked: Boolean(kpi.done),
  };
}

async function pushKpiChecklistPage(pageId, trackField, introText, projects, headers) {
  const existingBlocks = await fetchAllChildBlocks(pageId, headers);

  // Build desired flat list of heading + to_do items (skipping intro paragraph for fast diff)
  const desired = [];
  for (const proj of projects) {
    if (proj.status === 'bin') continue;
    desired.push({ type: 'heading_2', text: proj.name });
    for (const kpi of proj[trackField] || []) {
      const s = serializeDesiredKpi(kpi);
      desired.push({ type: 'to_do', text: s.text, checked: s.checked });
    }
  }

  // Extract existing headings & to_do blocks in order to see if we can do a blazing-fast in-place PATCH
  const existingStructured = existingBlocks.filter(
    (b) => b.type === 'heading_2' || b.type === 'to_do'
  );

  const sameShape =
    existingStructured.length === desired.length &&
    existingStructured.every((b, idx) => {
      const target = desired[idx];
      if (b.type !== target.type) return false;
      if (b.type === 'heading_2') {
        const curText = (b.heading_2?.rich_text || []).map((r) => r.plain_text).join('').trim();
        return curText === target.text;
      }
      return true;
    });

  if (sameShape) {
    // Fast path: only PATCH to_do blocks whose label or checked state actually changed!
    const changed = [];
    for (let i = 0; i < existingStructured.length; i++) {
      const curBlock = existingStructured[i];
      const target = desired[i];
      if (curBlock.type !== 'to_do') continue;
      const curText = (curBlock.to_do?.rich_text || []).map((r) => r.plain_text).join('').trim();
      const curChecked = Boolean(curBlock.to_do?.checked);
      if (curText !== target.text || curChecked !== target.checked) {
        changed.push({ id: curBlock.id, text: target.text, checked: target.checked });
      }
    }

    await runInBatches(changed, 5, async (item) => {
      await fetch(`https://api.notion.com/v1/blocks/${item.id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          to_do: {
            rich_text: [{ type: 'text', text: { content: item.text } }],
            checked: item.checked,
          },
        }),
      });
    });
    return;
  }

  // Structural change (added/removed/reordered KPIs): delete in parallel batches of 6, then append
  await runInBatches(existingBlocks, 6, (b) =>
    fetch(`https://api.notion.com/v1/blocks/${b.id}`, {
      method: 'DELETE',
      headers,
    })
  );

  const newBlocks = [
    {
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [{ type: 'text', text: { content: introText } }],
      },
    },
  ];

  for (const proj of projects) {
    if (proj.status === 'bin') continue;
    const list = proj[trackField] || [];
    newBlocks.push({
      object: 'block',
      type: 'heading_2',
      heading_2: {
        rich_text: [{ type: 'text', text: { content: proj.name } }],
      },
    });
    for (const kpi of list) {
      newBlocks.push(formatKpiToTodoBlock(kpi));
    }
  }

  for (let i = 0; i < newBlocks.length; i += 95) {
    const chunk = newBlocks.slice(i, i + 95);
    const resp = await fetch(
      `https://api.notion.com/v1/blocks/${formatUuid(pageId)}/children`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ children: chunk }),
      }
    );
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Failed pushing KPI blocks (${resp.status}): ${errText.slice(0, 120)}`);
    }
  }
}

export async function runNotionSync({
  mode,
  rootPageId,
  devKpisPageId,
  marketingKpisPageId,
  projects,
}) {
  const notionKey = process.env.NOTION_API_KEY;
  if (!notionKey) {
    return {
      configured: false,
      synced: false,
      message:
        'Notion live API key not configured yet. Add NOTION_API_KEY to .env and Vercel Environment Variables (and share your Projects page with that integration) to enable live Pull & Push for Projects + KPIs Development + KPIs Marketing.',
    };
  }

  const headers = {
    Authorization: `Bearer ${notionKey}`,
    'Notion-Version': '2022-06-28',
    'Content-Type': 'application/json',
  };

  const devPageId = devKpisPageId || DEFAULT_DEV_KPIS_PAGE_ID;
  const mktPageId = marketingKpisPageId || DEFAULT_MKT_KPIS_PAGE_ID;

  if (mode === 'push') {
    let updatedTitles = 0;
    const errors = [];

    // 1. Push ordered KPI checklists into KPIs Development & KPIs Marketing pages
    try {
      await pushKpiChecklistPage(
        devPageId,
        'devKpis',
        'Mastermind synced Development KPIs checklist (Level 0 → 100 unlocks Hashirama).',
        projects || [],
        headers
      );
    } catch (e) {
      errors.push(`KPIs Development: ${e.message}`);
    }

    try {
      await pushKpiChecklistPage(
        mktPageId,
        'marketingKpis',
        'Mastermind synced Marketing KPIs checklist (Level 0 → 100). Numeric targets use [current/target].',
        projects || [],
        headers
      );
    } catch (e) {
      errors.push(`KPIs Marketing: ${e.message}`);
    }

    // 2. Push status emoji titles to linked project pages in parallel batches
    const projectsWithNotion = (projects || []).filter((p) => Boolean(p.notionPageId));
    await runInBatches(projectsWithNotion, 6, async (proj) => {
      const suffix = STATUS_TO_EMOJI[proj.status] ? ` ${STATUS_TO_EMOJI[proj.status]}` : '';
      const newTitle = `${proj.name}${suffix}`.trim();
      try {
        const resp = await fetch(
          `https://api.notion.com/v1/pages/${formatUuid(proj.notionPageId)}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              properties: {
                title: {
                  title: [{ type: 'text', text: { content: newTitle } }],
                },
              },
            }),
          }
        );
        if (resp.ok) updatedTitles += 1;
      } catch (e) {
        errors.push(`${proj.name}: ${e.message}`);
      }
    });

    return {
      configured: true,
      synced: true,
      mode: 'push',
      updatedCount: updatedTitles,
      errors,
      syncedAt: new Date().toISOString(),
      message: `Pushed KPIs Development, KPIs Marketing & ${updatedTitles} project titles to Notion.${
        errors.length ? ` (${errors.length} warning(s))` : ''
      }`,
    };
  }

  // mode === 'pull' — Pull Projects board + KPIs Development + KPIs Marketing checklists
  const targetRoot = formatUuid(rootPageId || DEFAULT_ROOT_PAGE_ID);
  const blocks = await fetchAllChildBlocks(targetRoot, headers);
  let currentCategory = 'software_now';
  const existing = Array.isArray(projects) ? JSON.parse(JSON.stringify(projects)) : [];
  const byNotionId = new Map();
  for (const p of existing) {
    if (p.notionPageId) {
      byNotionId.set(normalizeNotionId(p.notionPageId), p);
    }
  }

  const ignoredTitles = ['standard development/design plan', 'kpis development', 'kpis marketing'];
  let updatedCount = 0;
  let addedCount = 0;
  const nowIso = new Date().toISOString();

  for (const block of blocks) {
    if (block.type === 'heading_1' || block.type === 'heading_2' || block.type === 'heading_3') {
      const rich = block[block.type]?.rich_text || [];
      const text = rich.map((r) => r.plain_text).join('');
      const mapped = headingToCategory(text);
      if (mapped) currentCategory = mapped;
      continue;
    }

    if (block.type === 'child_page') {
      const rawTitle = block.child_page?.title || '';
      const lowerTitle = rawTitle.toLowerCase().trim();
      if (ignoredTitles.some((t) => lowerTitle.includes(t))) continue;

      const normId = normalizeNotionId(block.id);
      const { cleanName, status } = parseNotionTitleAndStatus(rawTitle, currentCategory);
      const match = byNotionId.get(normId);

      if (match) {
        if (match.status !== status || match.category !== currentCategory || match.name !== cleanName) {
          match.status = status;
          match.category = currentCategory;
          match.name = cleanName;
          match.lastTouchedAt = nowIso;
          updatedCount += 1;
        }
      } else {
        const isService = currentCategory === 'services';
        existing.push({
          id: `notion-${normId.slice(0, 10)}`,
          name: cleanName,
          emoji: isService ? '🧭' : '⚔️',
          category: currentCategory,
          status,
          phaseMode: status === 'monitoring' ? 'marketing' : 'developing',
          isHashirama: status === 'monitoring',
          summary: 'Imported from Notion offline refresh — click to edit KPIs.',
          devGoal: 'Build MVP & release v1 publicly',
          marketingGoal: 'Launch marketing quests & grow revenue',
          notionUrl: `https://app.notion.com/p/${normId}`,
          notionPageId: normId,
          rewardPreset: currentCategory === 'large_later' ? 'modern-mansion' : 'porsche-gt3',
          rewardLabel: currentCategory === 'large_later' ? 'Cliffside Glass Mansion' : 'Porsche 911 GT3 RS',
          ceilingTier: currentCategory === 'large_later' ? 'mansion' : 'car',
          devKpis: createDefaultSoftwareDevKpis(`nd-${normId.slice(0, 4)}`, 0),
          marketingKpis: createDefaultMarketingKpis(`nm-${normId.slice(0, 4)}`),
          metrics: { mrr: 0, totalRevenue: 0, users: 0, currency: '£' },
          focusMinutesLogged: 0,
          lastTouchedAt: nowIso,
        });
        addedCount += 1;
      }
    }
  }

  // Pull both Notion KPI checklist pages into Mastermind
  let devKpiSynced = 0;
  let mktKpiSynced = 0;
  try {
    devKpiSynced = await pullKpiChecklistPage(devPageId, 'devKpis', existing, headers);
  } catch (e) {
    console.warn('Could not pull KPIs Development:', e.message);
  }
  try {
    mktKpiSynced = await pullKpiChecklistPage(mktPageId, 'marketingKpis', existing, headers);
  } catch (e) {
    console.warn('Could not pull KPIs Marketing:', e.message);
  }

  return {
    configured: true,
    synced: true,
    mode: 'pull',
    updatedCount,
    addedCount,
    devKpiSynced,
    mktKpiSynced,
    projects: existing,
    syncedAt: nowIso,
    message: `Pulled Notion: ${devKpiSynced} Dev KPI lists, ${mktKpiSynced} Marketing KPI lists, ${updatedCount} board updates, ${addedCount} new.`,
  };
}

export default async function handler(req, res) {
  if (!verifyAdmin(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    await connectToDatabase();
    let doc = await Mastermind.findOne({});
    if (!doc) {
      doc = await Mastermind.create(getDefaultMastermindData());
    }
    const current = doc.toObject();
    const mode = req.body?.mode === 'push' ? 'push' : 'pull';

    const result = await runNotionSync({
      mode,
      rootPageId: current.notionSync?.rootPageId,
      devKpisPageId: current.notionSync?.devKpisPageId,
      marketingKpisPageId: current.notionSync?.marketingKpisPageId,
      projects: req.body?.projects || current.projects,
    });

    if (result.synced) {
      const nextPayload = {
        ...current,
        projects: result.projects || current.projects,
        notionSync: {
          ...(current.notionSync || {}),
          devKpisPageId: current.notionSync?.devKpisPageId || DEFAULT_DEV_KPIS_PAGE_ID,
          devKpisPageUrl:
            current.notionSync?.devKpisPageUrl ||
            'https://app.notion.com/p/433b8fb3d6308170b3daf40d368cb9c8',
          marketingKpisPageId:
            current.notionSync?.marketingKpisPageId || DEFAULT_MKT_KPIS_PAGE_ID,
          marketingKpisPageUrl:
            current.notionSync?.marketingKpisPageUrl ||
            'https://app.notion.com/p/433b8fb3d630812daa24d16f37af85fa',
          lastSyncedAt: result.syncedAt,
          lastDirection: mode,
        },
        updatedAt: result.syncedAt,
      };
      delete nextPayload._id;
      delete nextPayload.__v;
      await Mastermind.findOneAndUpdate({}, nextPayload, {
        upsert: true,
        new: true,
        overwrite: true,
      });
      return res.status(200).json({ ...result, data: nextPayload });
    }

    return res.status(200).json(result);
  } catch (error) {
    console.error('Notion Sync Error:', error);
    return res.status(500).json({ error: 'Notion sync failed' });
  }
}
