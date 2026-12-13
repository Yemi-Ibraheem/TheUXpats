import { randomUUID } from 'node:crypto';
import { verifyAdminPassword } from './_auth.js';
import { insertValue, recentEnquiries } from './_supabase.js';

function readBrief(body) {
  const { name, email, service, message, website } = body || {};
  if (website || ![name,email,service,message].every(v => typeof v === 'string' && v.trim())) return null;
  if (name.length > 90 || email.length > 254 || service.length > 80 || message.length > 2000) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /[\r\n]/.test(name + service)) return null;
  return { name: name.trim(), email, service: service.trim(), message: message.trim(), created: new Date().toISOString() };
}

export function makeInbox({ authorised, save, list, preview = false }) {
  return async (req, res) => {
    res.setHeader('Cache-Control','no-store');
    try {
      if (req.method === 'GET') {
        if (!await authorised(req)) return res.status(401).json({ error: 'Sign in to read enquiries.' });
        return res.json({ entries: await list(), preview });
      }
      if (req.method !== 'POST') return res.status(405).json({ error: 'Unsupported method.' });
      if (req.headers['sec-fetch-site'] === 'cross-site' || !req.headers['content-type']?.startsWith('application/json')) {
        return res.status(403).json({ error: 'Submit through the studio website.' });
      }
      const brief = readBrief(req.body);
      if (!brief) return res.status(400).json({ error: 'Check your brief and email address.' });
      await save(brief);
      return res.status(201).json({ success: true, preview });
    } catch {
      return res.status(503).json({ error: 'The enquiry inbox is currently unavailable.' });
    }
  };
}

export default makeInbox({
  authorised: req => verifyAdminPassword(req.headers['x-admin-password']),
  save: brief => insertValue('enquiry-' + randomUUID(), brief),
  list: recentEnquiries,
});
