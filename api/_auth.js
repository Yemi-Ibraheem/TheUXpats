import crypto from 'node:crypto';
import mongoose from 'mongoose';

const schema = new mongoose.Schema({}, { strict: false, collection: 'mastermind_auth' });
const AuthState = mongoose.models.MastermindAuth || mongoose.model('MastermindAuth', schema);

let connected;
async function connect() {
  if (mongoose.connection.readyState !== 1) {
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured.');
    connected ||= mongoose.connect(process.env.MONGODB_URI, { dbName: 'uxpats' });
    await connected;
  }
}

export function hashSecret(secret, salt) {
  return crypto.scryptSync(secret, salt, 64).toString('hex');
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export async function verifyAdminPassword(password) {
  await connect();
  const state = await AuthState.findOne({ key: 'admin' }).lean();
  if (state?.passwordHash && state?.passwordSalt) {
    return safeEqual(hashSecret(password, state.passwordSalt), state.passwordHash);
  }
  return Boolean(process.env.ADMIN_PASSWORD) && safeEqual(password, process.env.ADMIN_PASSWORD);
}

export async function requestPasswordReset() {
  await connect();
  const email = process.env.ADMIN_EMAIL;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESET_EMAIL_FROM;
  if (!email || !apiKey || !from) throw new Error('Password reset email is not configured.');

  const token = crypto.randomBytes(32).toString('base64url');
  const tokenSalt = crypto.randomBytes(16).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await AuthState.findOneAndUpdate(
    { key: 'admin' },
    { $set: { resetHash: hashSecret(token, tokenSalt), resetSalt: tokenSalt, resetExpiresAt: expiresAt } },
    { upsert: true }
  );

  const origin = process.env.PUBLIC_SITE_URL || 'https://www.theuxpats.com';
  const link = `${origin}/mastermind#reset=${encodeURIComponent(token)}`;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Reset your UXpats Mastermind password',
      text: `Use this link to reset your Mastermind password. It expires in 30 minutes.\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
    }),
  });
  if (!response.ok) {
    await AuthState.updateOne({ key: 'admin' }, { $unset: { resetHash: 1, resetSalt: 1, resetExpiresAt: 1 } });
    throw new Error(`Email provider rejected reset message (${response.status}).`);
  }
}

export async function completePasswordReset(token, password) {
  await connect();
  const state = await AuthState.findOne({ key: 'admin' }).lean();
  if (!state?.resetHash || !state?.resetSalt || !state?.resetExpiresAt || new Date(state.resetExpiresAt) < new Date()) return false;
  if (!safeEqual(hashSecret(token, state.resetSalt), state.resetHash)) return false;

  const passwordSalt = crypto.randomBytes(16).toString('hex');
  await AuthState.updateOne(
    { key: 'admin', resetHash: state.resetHash },
    { $set: { passwordHash: hashSecret(password, passwordSalt), passwordSalt }, $unset: { resetHash: 1, resetSalt: 1, resetExpiresAt: 1 } }
  );
  return true;
}
