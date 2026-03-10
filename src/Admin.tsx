import { useEffect, useState } from 'react';
import defaultContent from './data/content.json';

function Admin() {
  const [content, setContent] = useState(defaultContent);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    fetch('/api/content')
      .then(res => res.json())
      .then(data => setContent(data))
      .catch(err => console.error('Failed to load content', err));
  }, []);

  const handleSave = async () => {
    setLoading(true);
    setSuccessMsg('');
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(content)
      });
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

  return (
    <div className="container" style={{ paddingTop: '10rem', paddingBottom: '5rem', maxWidth: '800px' }}>
      <div className="flex justify-between items-center mb-8">
        <h1 style={{ fontSize: '2.5rem' }}>CMS <span className="text-gradient">Admin</span></h1>
        <button onClick={handleSave} className="btn-primary" disabled={loading}>
          {loading ? 'Saving...' : 'Save Changes'}
        </button>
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
