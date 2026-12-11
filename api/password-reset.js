import { requestPasswordReset } from './_auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    await requestPasswordReset();
    return res.status(200).json({ message: 'If a reset can be sent, it will arrive shortly.' });
  } catch (error) {
    console.error('Password reset request failed:', error);
    // Do not reveal whether the address is registered or configured.
    return res.status(200).json({ message: 'If a reset can be sent, it will arrive shortly.' });
  }
}
