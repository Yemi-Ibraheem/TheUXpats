import { requestPasswordReset } from './_auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const requiredSettings = ['SUPABASE_URL', 'ADMIN_EMAIL', 'RESEND_API_KEY', 'RESET_EMAIL_FROM'];
  if (!process.env.SUPABASE_SECRET_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY) requiredSettings.push('SUPABASE_SECRET_KEY');
  const missingSettings = requiredSettings.filter((name) => !process.env[name]);
  if (missingSettings.length) {
    console.error(`Password reset is missing server settings: ${missingSettings.join(', ')}`);
    return res.status(503).json({ error: 'Password reset is not configured on this site. Please contact the site administrator.' });
  }
  try {
    if (!(await requestPasswordReset())) {
      return res.status(429).json({ error: 'Please wait a minute before requesting another reset link.' });
    }
    return res.status(200).json({ message: 'Reset email requested. Check your inbox and spam folder.' });
  } catch (error) {
    console.error('Password reset request failed:', error);
    return res.status(502).json({ error: 'The reset email could not be sent. Check the email provider settings and server logs.' });
  }
}
