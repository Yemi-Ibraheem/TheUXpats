import { getDefaultMastermindData } from './_mastermindSeed.js';
import { verifyAdminPassword } from './_auth.js';
import { ensureValue, setValue } from './_supabase.js';

async function verifyAdmin(req) {
  const headerPassword = req.headers['x-admin-password'];
  return typeof headerPassword === 'string' && verifyAdminPassword(headerPassword);
}

export default async function handler(req, res) {
  try {
    if (!(await verifyAdmin(req))) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (req.method === 'GET') {
      const data = await ensureValue('mastermind', getDefaultMastermindData());
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const payload = {
        ...req.body,
        updatedAt: new Date().toISOString(),
      };
      await setValue('mastermind', payload);
      return res.status(200).json({ success: true, updatedAt: payload.updatedAt });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Mastermind API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
