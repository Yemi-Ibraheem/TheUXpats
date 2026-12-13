const table = 'app_data';

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY must be configured.');
  return { url: url.replace(/\/$/, ''), key };
}

async function request(path, options = {}) {
  const { url, key } = config();
  const response = await fetch(`${url}/rest/v1/${table}${path}`, {
    ...options,
    headers: {
      apikey: key,
      ...(key.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }),
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!response.ok) throw new Error(`Supabase request failed (${response.status}): ${await response.text()}`);
  if (response.status === 204) return null;
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

export async function recentEnquiries() {
  const rows = await request('?key=like.enquiry-*&select=value&order=updated_at.desc&limit=100');
  return rows.map(row => row.value);
}

export async function getValue(key) {
  const rows = await request(`?key=eq.${encodeURIComponent(key)}&select=value&limit=1`);
  return rows?.[0]?.value ?? null;
}

export async function setValue(key, value) {
  await request('?on_conflict=key', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
  });
}

export async function ensureValue(key, value) {
  const current = await getValue(key);
  if (current !== null) return current;
  return await insertValue(key, value) ? value : await getValue(key);
}

export async function insertValue(key, value) {
  const rows = await request('?on_conflict=key&select=key', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify({ key, value }),
  });
  return rows.length === 1;
}

export async function replaceVersionedValue(key, revision, value) {
  const filters = new URLSearchParams({
    key: `eq.${key}`,
    'value->>revision': revision ? `eq.${revision}` : 'is.null',
    select: 'key',
  });
  const rows = await request(`?${filters}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ value, updated_at: new Date().toISOString() }),
  });
  return rows.length === 1;
}
