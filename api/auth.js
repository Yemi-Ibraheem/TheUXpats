// Vercel Serverless Function: POST /api/auth
import { completePasswordReset, verifyAdminPassword } from './_auth.js';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { password, token } = req.body || {};

    try {
      if (token) {
        if (typeof password !== 'string' || password.length < 12 || password.length > 256) {
            return res.status(400).json({ error: 'Choose a password with at least 12 characters.' });
        }
        if (!(await completePasswordReset(token, password))) {
            return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
        }
        return res.status(200).json({ reset: true });
      }

        if (typeof password === 'string' && await verifyAdminPassword(password)) {
            return res.status(200).json({ authenticated: true });
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        return res.status(500).json({ error: 'Authentication service unavailable' });
    }

    return res.status(401).json({ authenticated: false, error: 'Invalid password' });
}
