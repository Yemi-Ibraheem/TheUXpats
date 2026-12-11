import { ensureValue, setValue } from './_supabase.js';
import { verifyAdminPassword } from './_auth.js';

// --- Default Content (used to seed the database) ---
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

// --- Serverless Function Handler ---
export default async function handler(req, res) {
    try {
        if (req.method === 'GET') {
            const content = await ensureValue('content', defaultContent);
            return res.status(200).json(content);
        }

        if (req.method === 'POST') {
            if (!(await verifyAdminPassword(req.headers['x-admin-password']))) {
                return res.status(401).json({ error: 'Unauthorized' });
            }
            const newContent = req.body;
            // Upsert: update the single document, or create it if it doesn't exist
            await setValue('content', newContent);
            return res.status(200).json({ success: true });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('API Error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
