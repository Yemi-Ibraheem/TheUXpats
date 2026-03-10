import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Lightbulb, Rocket, MonitorSmartphone, MoveRight } from 'lucide-react';
import defaultContent from './data/content.json';

function Home() {
  const [scrolled, setScrolled] = useState(false);
  const [content, setContent] = useState(defaultContent);

  useEffect(() => {
    fetch('/api/content')
      .then(res => res.json())
      .then(data => setContent(data))
      .catch(err => console.error('Failed to fetch CMS content', err));
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const fadeUp = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0 }
  };

  const staggerContainer = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  return (
    <>
      <div 
        className="glow-blob" 
        style={{ top: '-20%', left: '-10%', background: 'radial-gradient(circle, rgba(58,180,74,0.2) 0%, rgba(0,0,0,0) 60%)' }}
      ></div>
      <div 
        className="glow-blob" 
        style={{ top: '40%', right: '-20%', background: 'radial-gradient(circle, rgba(16,138,68,0.15) 0%, rgba(0,0,0,0) 60%)' }}
      ></div>

      <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
        <div className="container flex items-center justify-between">
          <a href="#" className="logo flex items-center">
            <img src="/logo-white.png" alt="UXpats Logo" style={{ height: '56px', objectFit: 'contain' }} />
          </a>
          <div className="nav-links flex gap-8 d-none-md">
            <a href="#mission">Our Mission</a>
            <a href="#ai">AI & Business</a>
            <a href="#education">Education</a>
          </div>
          <button className="btn-secondary" style={{ padding: '0.6rem 1.5rem' }}>{content.hero.primaryButton}</button>
        </div>
      </nav>

      <main>
        {/* Hero Section */}
        <section className="section" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', paddingTop: '10rem' }}>
          <div className="container text-center">
            <motion.div
              initial="hidden"
              animate="visible"
              variants={staggerContainer}
              className="flex flex-col items-center"
            >
              <motion.div 
                variants={fadeUp} 
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="mb-2 inline-flex items-center gap-2"
                style={{ background: 'var(--glass-bg)', padding: '0.5rem 1rem', borderRadius: '30px', border: '1px solid var(--glass-border)', color: 'var(--text-secondary)', fontSize: '0.9rem' }}
              >
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-color)', display: 'inline-block' }}></span>
                {content.hero.badge}
              </motion.div>
              
              <motion.h1 
                variants={fadeUp} 
                transition={{ duration: 0.8, ease: "easeOut", delay: 0.1 }}
                className="hero-title"
              >
                {content.hero.titleLine1} <br/>
                <span className="text-gradient">{content.hero.titleLine2}</span>
              </motion.h1>

              <motion.p 
                variants={fadeUp} 
                transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                className="hero-subtitle"
              >
                {content.hero.subtitle}
              </motion.p>

              <motion.div 
                variants={fadeUp} 
                transition={{ duration: 0.8, ease: "easeOut", delay: 0.3 }}
                className="flex gap-4 justify-center"
              >
                <button className="btn-primary">
                  {content.hero.primaryButton} <MoveRight size={18} />
                </button>
                <button className="btn-secondary">
                  {content.hero.secondaryButton}
                </button>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Core Pillars */}
        <section id="mission" className="section">
          <div className="container">
            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={fadeUp}
              transition={{ duration: 0.8 }}
              className="text-center mb-8"
            >
              <h2 style={{ fontSize: '3rem', marginBottom: '1rem' }}>{content.pillars.title} <span className="text-gradient">{content.pillars.titleHighlight}</span></h2>
              <p style={{ color: 'var(--text-secondary)', maxWidth: '600px', margin: '0 auto' }}>{content.pillars.subtitle}</p>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                { icon: <MonitorSmartphone size={32} color="#8CC63F" />, title: content.pillars.items[0].title, desc: content.pillars.items[0].description },
                { icon: <Bot size={32} color="#3AB44A" />, title: content.pillars.items[1].title, desc: content.pillars.items[1].description },
                { icon: <Lightbulb size={32} color="#108A44" />, title: content.pillars.items[2].title, desc: content.pillars.items[2].description }
              ].map((item, idx) => (
                <motion.div 
                  key={idx}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: "-50px" }}
                  variants={{
                    hidden: { opacity: 0, y: 30 },
                    visible: { opacity: 1, y: 0, transition: { delay: idx * 0.2, duration: 0.6 } }
                  }}
                  className="glass-card flex flex-col items-center text-center"
                >
                  <div style={{ background: 'rgba(255,255,255,0.05)', padding: '1.2rem', borderRadius: '20px', marginBottom: '1.5rem' }}>
                    {item.icon}
                  </div>
                  <h3 style={{ fontSize: '1.5rem', marginBottom: '0.8rem' }}>{item.title}</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>{item.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section id="ai" className="section" style={{ position: 'relative' }}>
          <div className="container">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <motion.div
                initial={{ opacity: 0, x: -50 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8 }}
              >
                <div style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '24px', overflow: 'hidden', height: '400px', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ position: 'absolute', width: '200px', height: '200px', background: 'var(--accent-color)', filter: 'blur(100px)', opacity: 0.4 }}></div>
                  <Rocket size={120} color="white" style={{ opacity: 0.8 }} />
                </div>
              </motion.div>
              
              <motion.div
                initial={{ opacity: 0, x: 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8 }}
                style={{ paddingLeft: '2rem' }}
              >
                <h2 style={{ fontSize: '2.5rem', marginBottom: '1.5rem' }}>{content.aiSection.title}</h2>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '1.1rem' }}>
                  {content.aiSection.description}
                </p>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
                  {content.aiSection.bullets.map((li, i) => (
                    <li key={i} className="flex items-center gap-4">
                      <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: 'rgba(16,138,68,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-color)' }}></div>
                      </div>
                      <span>{li}</span>
                    </li>
                  ))}
                </ul>
                <button className="btn-secondary">{content.aiSection.button}</button>
              </motion.div>
            </div>
          </div>
        </section>

      </main>

      <footer>
        <div className="container flex flex-col items-center text-center">
          <a href="#" className="logo flex items-center mb-4">
            <img src="/logo-white.png" alt="UXpats Logo" style={{ height: '56px', objectFit: 'contain' }} />
          </a>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '400px', marginBottom: '2rem' }}>
            {content.footer.description}
          </p>
          <div style={{ width: '100%', height: '1px', background: 'var(--glass-border)', margin: '2rem 0' }}></div>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem' }}>{content.footer.copyright}</p>
        </div>
      </footer>
    </>
  );
}

export default Home;
