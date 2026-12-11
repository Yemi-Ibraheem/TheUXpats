import mongoose from 'mongoose';
import { getDefaultMastermindData } from './_mastermindSeed.js';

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

function verifyAdmin(req) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) return false;
  const headerPassword = req.headers['x-admin-password'];
  return typeof headerPassword === 'string' && headerPassword === adminPassword;
}

export default async function handler(req, res) {
  if (!verifyAdmin(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    await connectToDatabase();

    if (req.method === 'GET') {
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
      return res.status(200).json(obj);
    }

    if (req.method === 'POST') {
      const payload = {
        ...req.body,
        updatedAt: new Date().toISOString(),
      };
      await Mastermind.findOneAndUpdate({}, payload, {
        upsert: true,
        new: true,
        overwrite: true,
      });
      return res.status(200).json({ success: true, updatedAt: payload.updatedAt });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Mastermind API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
