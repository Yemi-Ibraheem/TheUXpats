# Mastermind password reset setup

The Mastermind password is checked by the deployed server. Changing `ADMIN_PASSWORD` in a local `.env` file does not change the live Vercel setting.

Add these environment variables to the Vercel project, then redeploy:

- `ADMIN_EMAIL`: the private recipient address for reset links. The page never displays or confirms this address.
- `RESEND_API_KEY`: an API key for a Resend account that can send email.
- `RESET_EMAIL_FROM`: a verified sender, for example `UXpats <security@your-verified-domain.com>`.
- `PUBLIC_SITE_URL`: optional; defaults to `https://www.theuxpats.com`.
- `MONGODB_URI`: already required by the live Mastermind API. Reset tokens and the replacement password hash are stored in the `uxpats.mastermind_auth` collection.

Reset links expire after 30 minutes and can be used once. The new password must be at least 12 characters. After the first successful reset, the database-backed password hash takes precedence over `ADMIN_PASSWORD` for Mastermind login, data access, and Notion sync.

If the current live password is wrong before setup, check the Vercel `ADMIN_PASSWORD` value against the intended password. A mismatch between Vercel and local `.env` is the likely cause; the deployed setting cannot be read from the public site.
