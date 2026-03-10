import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// --- MongoDB Connection ---
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error('ERROR: MONGODB_URI is not defined in .env file');
  process.exit(1);
}

await mongoose.connect(MONGODB_URI, { dbName: 'uxpats' });
console.log('Connected to MongoDB Atlas');

// --- Mongoose Schema ---
const contentSchema = new mongoose.Schema({}, { strict: false });
const Content = mongoose.models.Content || mongoose.model('Content', contentSchema);

// --- Default Content ---
const defaultContent = {
  "hero": {
    "badge": "Pioneering the Future of UX",
    "titleLine1": "Breaking Barriers with",
    "titleLine2": "AI & Design",
    "subtitle": "UXpats is on a mission to elevate digital products globally. We harness the power of AI to bridge business gaps and educate the next generation of innovators.",
    "primaryButton": "Join the Mission",
    "secondaryButton": "Explore Visions"
  },
  "pillars": {
    "title": "Our",
    "titleHighlight": "Core Pillars",
    "subtitle": "We believe in a holistic approach to crafting digital experiences that empower businesses and individuals alike.",
    "items": [
      { "title": "Digital Products", "description": "Elevating user experience across all platforms with intuitive, human-centric design." },
      { "title": "AI Integration", "description": "Working alongside artificial intelligence to optimize workflows and break complex business barriers." },
      { "title": "Next-Gen Education", "description": "Teaching and mentoring the new generation to shape the future of technology responsibly." }
    ]
  },
  "aiSection": {
    "title": "Breaking Business Barriers",
    "description": "By seamlessly blending AI capabilities with expert UX strategies, UXpats redefines what's possible. We simplify complex business operations and unlock unprecedented growth opportunities.",
    "bullets": [
      "Automated workflows & intelligent insights",
      "User-centered AI product design",
      "Strategic consulting for digital transformation"
    ],
    "button": "Explore AI Solutions"
  },
  "footer": {
    "description": "Innovating user experience. Empowering businesses through AI. Educating the next generation.",
    "copyright": "© 2026 UXpats. All rights reserved."
  }
};

// --- API Routes ---
app.post('/api/auth', (req, res) => {
  const { password } = req.body;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    return res.status(500).json({ error: 'Admin password not configured' });
  }
  if (password === adminPassword) {
    return res.status(200).json({ authenticated: true });
  }
  return res.status(401).json({ authenticated: false, error: 'Invalid password' });
});

app.get('/api/content', async (req, res) => {
  try {
    let doc = await Content.findOne({});
    if (!doc) {
      doc = await Content.create(defaultContent);
    }
    const obj = doc.toObject();
    delete obj._id;
    delete obj.__v;
    res.json(obj);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to read content' });
  }
});

app.post('/api/content', async (req, res) => {
  try {
    const newContent = req.body;
    await Content.findOneAndUpdate({}, newContent, { upsert: true, new: true, overwrite: true });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to write content' });
  }
});

app.listen(PORT, () => {
  console.log(`CMS Backend running on http://localhost:${PORT}`);
});
