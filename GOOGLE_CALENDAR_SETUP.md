# Mastermind Calendar setup

Mastermind’s Calendar tab reads and creates events on the signed-in Google account’s primary calendar. Choose a KPI or drag it from the backlog to a free slot. Use **Add event** or open a free slot to enter something manually. All times display in Europe/London, including daylight saving changes.

1. In [Google Cloud Console](https://console.cloud.google.com/), select a project and enable the [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com).
2. Configure the [Google Auth Platform](https://console.cloud.google.com/auth/overview) for the project. Use the scope `https://www.googleapis.com/auth/calendar.events.owned`. For an external app in Testing, add the Google account that will be used with Mastermind as a test user.
3. Create an OAuth client of type **Web application** in [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients). Add `https://www.theuxpats.com` to **Authorized JavaScript origins**. To use it locally, add `http://localhost` and `http://localhost:5173`. Add the exact preview origin only if using an approved preview URL. The popup flow uses no redirect URI.
4. Add the OAuth **Client ID** to Vercel as a Production Config value named `VITE_GOOGLE_CALENDAR_CLIENT_ID`, then deploy the current source. For local development, use the same variable in `.env` and restart Vite. This browser integration uses the public client ID. Keep the client secret in Google Cloud.
5. Sign in to Mastermind and use **Calendar → Connect Google Calendar** to approve access. Google issues a short-lived token that stays in the tab. Reloading or closing Mastermind clears it.

See [Google Identity Services setup](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid) and the [Google Calendar permission scopes](https://developers.google.com/workspace/calendar/api/auth).
