// Vercel Serverless Function: POST /api/auth
export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { password } = req.body;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminPassword) {
        return res.status(500).json({ error: 'Admin password not configured on server' });
    }

    if (password === adminPassword) {
        return res.status(200).json({ authenticated: true });
    }

    return res.status(401).json({ authenticated: false, error: 'Invalid password' });
}
