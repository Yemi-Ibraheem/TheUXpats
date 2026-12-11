import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { defaultContent, normalizeContent } from './content';

const SESSION_KEY = 'uxpats_admin_pw';

function Admin() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [content, setContent] = useState(defaultContent);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    const cached = sessionStorage.getItem(SESSION_KEY);
    if (!cached) return;
    fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: cached }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.authenticated) setIsAuthenticated(true);
      })
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (data.authenticated) {
        sessionStorage.setItem(SESSION_KEY, password);
        setIsAuthenticated(true);
      } else {
        setAuthError('Incorrect password.');
      }
    } catch {
      setAuthError('Failed to connect to server.');
    }
    setAuthLoading(false);
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    fetch('/api/content')
      .then(res => res.json())
      .then(data => setContent(normalizeContent(data)))
      .catch(err => console.error('Failed to load content', err));
  }, [isAuthenticated]);

  const handleSave = async () => {
    setLoading(true);
    setSuccessMsg('');
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': sessionStorage.getItem(SESSION_KEY) || '',
        },
        body: JSON.stringify(normalizeContent(content))
      });
      if (res.status === 401) {
        sessionStorage.removeItem(SESSION_KEY);
        setIsAuthenticated(false);
        setAuthError('Please sign in again before saving.');
      }
      if (res.ok) {
        setSuccessMsg('Content saved successfully!');
        setTimeout(() => setSuccessMsg(''), 3000);
      }
    } catch (err) {
      console.error('Failed to save content', err);
    }
    setLoading(false);
  };

  const handleChange = (path: string[], value: string) => {
    setContent(prev => {
      const newContent = JSON.parse(JSON.stringify(prev)); // Deep clone
      let current = newContent;
      for (let i = 0; i < path.length - 1; i++) {
        current = current[path[i]];
      }
      current[path[path.length - 1]] = value;
      return newContent;
    });
  };

  const inputStyle = {
    width: '100%',
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)',
    color: 'white',
    padding: '0.8rem',
    borderRadius: '8px',
    marginBottom: '1rem',
    fontFamily: 'Inter',
    fontSize: '0.95rem'
  };

  const labelStyle = {
    display: 'block',
    marginBottom: '0.4rem',
    color: '#a1a1aa',
    fontSize: '0.85rem',
    textTransform: 'uppercase' as const,
    letterSpacing: '1px'
  };

  const sectionStyle = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '16px',
    padding: '2rem',
    marginBottom: '2rem'
  };

  // --- Login Screen ---
  if (!isAuthenticated) {
    return (
      <div className="container" style={{ paddingTop: '15rem', paddingBottom: '5rem', maxWidth: '420px' }}>
        <div style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '24px',
          padding: '3rem 2.5rem',
          textAlign: 'center'
        }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: '16px',
            background: 'linear-gradient(135deg, rgba(58,180,74,0.2), rgba(16,138,68,0.2))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 1.5rem', fontSize: '1.5rem'
          }}>🔒</div>
          <h2 style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>Admin <span className="text-gradient">Login</span></h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '2rem' }}>
            Enter the admin password to access the CMS.
          </p>
          <form onSubmit={handleLogin}>
            <div style={{ position: 'relative' }}>
            <input
              type={passwordVisible ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                ...inputStyle,
                textAlign: 'center',
                fontSize: '1.1rem',
                padding: '1rem 3rem 1rem 1rem',
                marginBottom: '1.2rem'
              }}
              autoFocus
            />
            <button
              type="button"
              aria-label="Hold to show password"
              title="Hold to show password"
              onPointerDown={(e) => { e.preventDefault(); setPasswordVisible(true); }}
              onPointerUp={() => setPasswordVisible(false)}
              onPointerLeave={() => setPasswordVisible(false)}
              onPointerCancel={() => setPasswordVisible(false)}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setPasswordVisible(true); } }}
              onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') setPasswordVisible(false); }}
              onBlur={() => setPasswordVisible(false)}
              style={{ position: 'absolute', right: '0.65rem', top: '42%', transform: 'translateY(-50%)', display: 'grid', placeItems: 'center', border: 0, background: 'transparent', color: '#a1a1aa', padding: '0.4rem', cursor: 'pointer' }}
            >
              {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            </div>
            {authError && (
              <p style={{ color: '#ef4444', fontSize: '0.85rem', marginBottom: '1rem' }}>{authError}</p>
            )}
            <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={authLoading}>
              {authLoading ? 'Checking...' : 'Enter'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- Admin Panel (after login) ---
  return (
    <div className="container" style={{ paddingTop: '10rem', paddingBottom: '5rem', maxWidth: '800px' }}>
      <div className="flex justify-between items-center mb-8" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <h1 style={{ fontSize: '2.5rem' }}>CMS <span className="text-gradient">Admin</span></h1>
        <div className="flex items-center gap-4">
          <Link
            to="/mastermind"
            className="btn-secondary"
            style={{ textDecoration: 'none', fontSize: '0.95rem', padding: '0.7rem 1.4rem' }}
          >
            👑 Open Mastermind
          </Link>
          <button onClick={handleSave} className="btn-primary" disabled={loading}>
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {successMsg && (
        <div style={{ background: 'rgba(16,138,68,0.2)', color: '#3AB44A', padding: '1rem', borderRadius: '8px', marginBottom: '2rem', border: '1px solid rgba(58,180,74,0.3)' }}>
          {successMsg}
        </div>
      )}

      <div style={sectionStyle}>
        <h2 className="mb-4">Hero Section</h2>
        <label style={labelStyle}>Badge Text</label>
        <input style={inputStyle} value={content.hero.badge} onChange={(e) => handleChange(['hero', 'badge'], e.target.value)} />

        <label style={labelStyle}>Title Line 1</label>
        <input style={inputStyle} value={content.hero.titleLine1} onChange={(e) => handleChange(['hero', 'titleLine1'], e.target.value)} />

        <label style={labelStyle}>Title Line 2 (Highlighted)</label>
        <input style={inputStyle} value={content.hero.titleLine2} onChange={(e) => handleChange(['hero', 'titleLine2'], e.target.value)} />

        <label style={labelStyle}>Subtitle</label>
        <textarea style={{ ...inputStyle, minHeight: '100px' }} value={content.hero.subtitle} onChange={(e) => handleChange(['hero', 'subtitle'], e.target.value)} />

        <label style={labelStyle}>Primary Button</label>
        <input style={inputStyle} value={content.hero.primaryButton} onChange={(e) => handleChange(['hero', 'primaryButton'], e.target.value)} />
      </div>

      <div style={sectionStyle}>
        <h2 className="mb-4">Core Pillars Section</h2>
        <label style={labelStyle}>Section Title</label>
        <input style={inputStyle} value={content.pillars.title} onChange={(e) => handleChange(['pillars', 'title'], e.target.value)} />

        <label style={labelStyle}>Section Title (Highlighted)</label>
        <input style={inputStyle} value={content.pillars.titleHighlight} onChange={(e) => handleChange(['pillars', 'titleHighlight'], e.target.value)} />

        <label style={labelStyle}>Section Subtitle</label>
        <textarea style={{ ...inputStyle, minHeight: '80px' }} value={content.pillars.subtitle} onChange={(e) => handleChange(['pillars', 'subtitle'], e.target.value)} />

        {content.pillars.items.map((item, idx) => (
          <div key={idx} style={{ padding: '1.5rem', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', marginTop: '1.5rem' }}>
            <h4 className="mb-2">Pillar {idx + 1}</h4>
            <label style={labelStyle}>Title</label>
            <input style={inputStyle} value={item.title} onChange={(e) => handleChange(['pillars', 'items', idx.toString(), 'title'], e.target.value)} />
            <label style={labelStyle}>Description</label>
            <textarea style={{ ...inputStyle, minHeight: '80px', marginBottom: 0 }} value={item.description} onChange={(e) => handleChange(['pillars', 'items', idx.toString(), 'description'], e.target.value)} />
          </div>
        ))}
      </div>

      <div style={sectionStyle}>
        <h2 className="mb-4">AI Section</h2>
        <label style={labelStyle}>Title</label>
        <input style={inputStyle} value={content.aiSection.title} onChange={(e) => handleChange(['aiSection', 'title'], e.target.value)} />
        <label style={labelStyle}>Description</label>
        <textarea style={{ ...inputStyle, minHeight: '100px' }} value={content.aiSection.description} onChange={(e) => handleChange(['aiSection', 'description'], e.target.value)} />
        <label style={labelStyle}>Button</label>
        <input style={inputStyle} value={content.aiSection.button} onChange={(e) => handleChange(['aiSection', 'button'], e.target.value)} />
      </div>

      <div style={sectionStyle}>
        <h2 className="mb-4">Footer Section</h2>
        <label style={labelStyle}>Description</label>
        <textarea style={{ ...inputStyle, minHeight: '80px' }} value={content.footer.description} onChange={(e) => handleChange(['footer', 'description'], e.target.value)} />
        <label style={labelStyle}>Copyright</label>
        <input style={inputStyle} value={content.footer.copyright} onChange={(e) => handleChange(['footer', 'copyright'], e.target.value)} />
      </div>

      <button onClick={handleSave} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
        {loading ? 'Saving...' : 'Save All Changes'}
      </button>

    </div>
  );
}

export default Admin;
