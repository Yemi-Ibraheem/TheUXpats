import crypto from 'node:crypto';
import { getValue, insertValue, replaceVersionedValue } from './_supabase.js';

const authKey = 'mastermind_auth';

export function hashSecret(secret, salt) {
  return crypto.scryptSync(secret, salt, 64).toString('hex');
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export async function verifyAdminPassword(password) {
  if (typeof password !== 'string' || password.length === 0 || password.length > 256) return false;
  const state = await getValue(authKey);
  if (state?.passwordHash && state?.passwordSalt) {
    return safeEqual(hashSecret(password, state.passwordSalt), state.passwordHash);
  }
  return Boolean(process.env.ADMIN_PASSWORD) && safeEqual(password, process.env.ADMIN_PASSWORD);
}

export async function requestPasswordReset() {
  const email = process.env.ADMIN_EMAIL;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESET_EMAIL_FROM;
  if (!email || !apiKey || !from) throw new Error('Password reset email is not configured.');

  const token = crypto.randomBytes(32).toString('base64url');
  const tokenSalt = crypto.randomBytes(16).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const origin = process.env.PUBLIC_SITE_URL || 'https://www.theuxpats.com';
  const link = new URL('/mastermind', origin);
  link.hash = `reset=${encodeURIComponent(token)}`;
  const state = await getValue(authKey);
  if (Date.now() - (state?.resetRequestedAt ?? 0) < 60_000) return false;

  const revision = crypto.randomUUID();
  const pending = {
    ...state,
    revision,
    resetHash: hashSecret(token, tokenSalt),
    resetSalt: tokenSalt,
    resetExpiresAt: expiresAt,
    resetRequestedAt: Date.now(),
  };
  const reserved = state
    ? await replaceVersionedValue(authKey, state.revision, pending)
    : await insertValue(authKey, pending);
  if (!reserved) return false;

  try {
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
      const details = await response.json().catch(() => null);
      const code = /^[a-z_]+$/.test(details?.name || '') ? ` ${details.name}` : '';
      throw new Error(`Email provider rejected reset message (${response.status}${code}).`);
    }
    return true;
  } catch (error) {
    await replaceVersionedValue(authKey, revision, {
      ...state,
      revision: crypto.randomUUID(),
      resetRequestedAt: pending.resetRequestedAt,
    });
    throw error;
  }
}

export async function completePasswordReset(token, password) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const state = await getValue(authKey);
  if (!state?.resetHash || !state?.resetSalt || !state?.resetExpiresAt || new Date(state.resetExpiresAt) < new Date()) return false;
  if (!safeEqual(hashSecret(token, state.resetSalt), state.resetHash)) return false;
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  return replaceVersionedValue(authKey, state.revision, {
    revision: crypto.randomUUID(),
    passwordHash: hashSecret(password, passwordSalt),
    passwordSalt,
  });
}
