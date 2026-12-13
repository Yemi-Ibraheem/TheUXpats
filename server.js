import 'dotenv/config';
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import { getDefaultMastermindData } from './api/_mastermindSeed.js';
import { runNotionSync } from './api/notion-sync.js';
import { createDailyTodoHandler } from './api/mastermind-todo.js';
import { makeInbox } from './api/enquiries.js';

const app = express();
const PORT = 3001;
const LOCAL_MM_FILE = path.resolve(process.cwd(), '.mastermind.local.json');

app.use(cors());

// Pure Node JSON body parser (avoids Express/body-parser lazy iconv-lite reads on OneDrive stubs)
app.use((req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }
  const chunks = [];
  let size = 0;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size <= 4 * 1024 * 1024) chunks.push(chunk);
  });
  req.on('end', () => {
    const raw = Buffer.concat(chunks).toString('utf8').trim();
    if (!raw) {
      req.body = {};
      return next();
    }
    try {
      req.body = JSON.parse(raw);
      return next();
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
  });
  req.on('error', () => {
    res.status(400).json({ error: 'Failed to read request body' });
  });
});

// --- MongoDB Connection (with resilient local fallback for offline/DNS-restricted dev) ---
let useMongo = false;
const MONGODB_URI = process.env.MONGODB_URI;

if (MONGODB_URI) {
  try {
    // Work around Node 24 Windows local DNS SRV refusal by preferring public DNS if needed
    try {
      dns.setServers(['1.1.1.1', '8.8.8.8']);
    } catch {
      // Ignore if environment disallows custom DNS servers
    }
    await mongoose.connect(MONGODB_URI, {
      dbName: 'uxpats',
      serverSelectionTimeoutMS: 5000,
    });
    useMongo = true;
    console.log('Connected to MongoDB Atlas');
  } catch (err) {
    console.warn('MongoDB Atlas unreachable locally — using local JSON fallback:', err.message);
  }
} else {
  console.warn('MONGODB_URI not set — using local JSON fallback for dev');
}

// --- Mongoose Schemas ---
const contentSchema = new mongoose.Schema({}, { strict: false });
const Content = mongoose.models.Content || mongoose.model('Content', contentSchema);

const mastermindSchema = new mongoose.Schema({}, { strict: false });
const Mastermind = mongoose.models.Mastermind || mongoose.model('Mastermind', mastermindSchema);

function verifyAdminRequest(req) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) return false;
  const headerPassword = req.headers['x-admin-password'];
  return typeof headerPassword === 'string' && headerPassword === adminPassword;
}

function readLocalMastermind() {
  if (fs.existsSync(LOCAL_MM_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_MM_FILE, 'utf8'));
      if ((parsed.schemaVersion || 1) >= 2) {
        return parsed;
      }
      // Auto-upgrade v1 local file to v2 while preserving journal & activity log
      const upgraded = getDefaultMastermindData();
      if (Array.isArray(parsed.journal) && parsed.journal.length > 0) {
        upgraded.journal = parsed.journal;
      }
      if (parsed.activityLog) {
        upgraded.activityLog = { ...upgraded.activityLog, ...parsed.activityLog };
      }
      fs.writeFileSync(LOCAL_MM_FILE, JSON.stringify(upgraded, null, 2), 'utf8');
      return upgraded;
    } catch {
      // fall through to seed
    }
  }
  const seeded = getDefaultMastermindData();
  fs.writeFileSync(LOCAL_MM_FILE, JSON.stringify(seeded, null, 2), 'utf8');
  return seeded;
}

function writeLocalMastermind(payload) {
  fs.writeFileSync(LOCAL_MM_FILE, JSON.stringify(payload, null, 2), 'utf8');
}

const localBriefs = new Map();
app.all('/api/mastermind-todo', createDailyTodoHandler({
  verify: (password) => verifyAdminRequest({ headers: { 'x-admin-password': password } }),
  readProjects: async () => useMongo
    ? (await Mastermind.findOne({}).lean()) ?? getDefaultMastermindData()
    : readLocalMastermind(),
  read: (key) => localBriefs.get(key),
  insert: (key, value) => {
    if (localBriefs.has(key)) return false;
    localBriefs.set(key, value);
    return true;
  },
  replace: (key, revision, value) => {
    if (localBriefs.get(key)?.revision !== revision) return false;
    localBriefs.set(key, value);
    return true;
  },
}));

// --- Default Content ---
let localContentCache = {
  hero: {
    badge: 'Pioneering the Future of UX',
    titleLine1: 'Breaking Barriers with',
    titleLine2: 'AI & Design',
    subtitle:
      'UXpats is on a mission to elevate digital products globally. We harness the power of AI to bridge business gaps and educate the next generation of innovators.',
    primaryButton: 'Join the Mission',
    secondaryButton: 'Explore Visions',
  },
  pillars: {
    title: 'Our',
    titleHighlight: 'Core Pillars',
    subtitle:
      'We believe in a holistic approach to crafting digital experiences that empower businesses and individuals alike.',
    items: [
      {
        title: 'Digital Products',
        description:
          'Elevating user experience across all platforms with intuitive, human-centric design.',
      },
      {
        title: 'AI Integration',
        description:
          'Working alongside artificial intelligence to optimize workflows and break complex business barriers.',
      },
      {
        title: 'Next-Gen Education',
        description:
          'Teaching and mentoring the new generation to shape the future of technology responsibly.',
      },
    ],
  },
  aiSection: {
    title: 'Breaking Business Barriers',
    description:
      "By seamlessly blending AI capabilities with expert UX strategies, UXpats redefines what's possible. We simplify complex business operations and unlock unprecedented growth opportunities.",
    bullets: [
      'Automated workflows & intelligent insights',
      'User-centered AI product design',
      'Strategic consulting for digital transformation',
    ],
    button: 'Explore AI Solutions',
  },
  footer: {
    description:
      'Innovating user experience. Empowering businesses through AI. Educating the next generation.',
    copyright: '© 2026 UXpats. All rights reserved.',
  },
};

// --- API Routes ---
// Keep development submissions isolated from the live studio inbox.
const previewEntries = [];
app.all('/api/enquiries', makeInbox({
  preview: true,
  authorised: verifyAdminRequest,
  save: brief => {
    previewEntries.unshift(brief);
    if (previewEntries.length > 100) previewEntries.pop();
  },
  list: () => previewEntries,
}));

app.post('/api/auth', (req, res) => {
  const { password } = req.body;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    return res.status(500).json({ error: 'Admin password not configured' });
  }
  if (password === adminPassword) {
    return res.status(200).json({ authenticated: true });
  }
  return res.status(401).json({ authenticated: false, error: 'Invalid password' });
});

app.get('/api/content', async (req, res) => {
  try {
    if (!useMongo) return res.json(localContentCache);
    let doc = await Content.findOne({});
    if (!doc) {
      doc = await Content.create(localContentCache);
    }
    const obj = doc.toObject();
    delete obj._id;
    delete obj.__v;
    res.json(obj);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to read content' });
  }
});

app.post('/api/content', async (req, res) => {
  try {
    const newContent = req.body;
    if (!useMongo) {
      localContentCache = newContent;
      return res.json({ success: true });
    }
    await Content.findOneAndUpdate({}, newContent, {
      upsert: true,
      new: true,
      overwrite: true,
    });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to write content' });
  }
});

// --- Mastermind Private API Routes ---
app.get('/api/mastermind', async (req, res) => {
  if (!verifyAdminRequest(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    if (!useMongo) {
      return res.json(readLocalMastermind());
    }
    let doc = await Mastermind.findOne({});
    if (!doc || (doc.toObject().schemaVersion || 1) < 2) {
      const seeded = getDefaultMastermindData();
      if (doc) {
        const old = doc.toObject();
        if (Array.isArray(old.journal) && old.journal.length > 0) seeded.journal = old.journal;
        if (old.activityLog) seeded.activityLog = { ...seeded.activityLog, ...old.activityLog };
      }
      doc = await Mastermind.findOneAndUpdate({}, seeded, {
        upsert: true,
        new: true,
        overwrite: true,
      });
    }
    const obj = doc.toObject();
    delete obj._id;
    delete obj.__v;
    res.json(obj);
  } catch (error) {
    console.error('Failed to read mastermind:', error);
    res.status(500).json({ error: 'Failed to read mastermind data' });
  }
});

app.post('/api/mastermind', async (req, res) => {
  if (!verifyAdminRequest(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const payload = {
      ...req.body,
      updatedAt: new Date().toISOString(),
    };
    if (!useMongo) {
      writeLocalMastermind(payload);
      return res.json({ success: true, updatedAt: payload.updatedAt });
    }
    await Mastermind.findOneAndUpdate({}, payload, {
      upsert: true,
      new: true,
      overwrite: true,
    });
    res.json({ success: true, updatedAt: payload.updatedAt });
  } catch (error) {
    console.error('Failed to write mastermind:', error);
    res.status(500).json({ error: 'Failed to save mastermind data' });
  }
});

app.post('/api/notion-sync', async (req, res) => {
  if (!verifyAdminRequest(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    let current;
    if (!useMongo) {
      current = readLocalMastermind();
    } else {
      let doc = await Mastermind.findOne({});
      if (!doc) {
        doc = await Mastermind.create(getDefaultMastermindData());
      }
      current = doc.toObject();
    }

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
          devKpisPageId:
            current.notionSync?.devKpisPageId || '433b8fb3-d630-8170-b3da-f40d368cb9c8',
          devKpisPageUrl:
            current.notionSync?.devKpisPageUrl ||
            'https://app.notion.com/p/433b8fb3d6308170b3daf40d368cb9c8',
          marketingKpisPageId:
            current.notionSync?.marketingKpisPageId || '433b8fb3-d630-812d-aa24-d16f37af85fa',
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
      if (!useMongo) {
        writeLocalMastermind(nextPayload);
      } else {
        await Mastermind.findOneAndUpdate({}, nextPayload, {
          upsert: true,
          new: true,
          overwrite: true,
        });
      }
      return res.json({ ...result, data: nextPayload });
    }

    return res.json(result);
  } catch (error) {
    console.error('Notion sync failed:', error);
    res.status(500).json({ error: 'Notion sync failed' });
  }
});

app.use((err, _req, res, _next) => {
  console.error('Unhandled API Error:', err);
  res.status(500).json({ error: err?.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`UXpats + Mastermind Backend running on http://localhost:${PORT} (${useMongo ? 'MongoDB Atlas' : 'Local JSON'})`);
});
