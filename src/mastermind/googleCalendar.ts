export const CALENDAR_ZONE = 'Europe/London';
export const SLOT_MINUTES = 15;
const slotMs = SLOT_MINUTES * 60_000;
const eventsUrl = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const scope = 'https://www.googleapis.com/auth/calendar.events.owned';
const dayClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: CALENDAR_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});
const timeClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: CALENDAR_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

interface TokenResponse {
  access_token?: string;
  scope?: string;
  expires_in?: number | string;
  error?: string;
}

interface IdentityApi {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    include_granted_scopes: boolean;
    callback: (response: TokenResponse) => void;
    error_callback: (error: { type: string }) => void;
  }) => { requestAccessToken: (options: { prompt: string }) => void };
}

function identityApi() {
  return (window as Window & {
    google?: { accounts?: { oauth2?: IdentityApi } };
  }).google?.accounts?.oauth2;
}

let identityLoader: Promise<IdentityApi> | undefined;

export function loadCalendarIdentity() {
  const loaded = identityApi();
  if (loaded) return Promise.resolve(loaded);
  if (!identityLoader) {
    identityLoader = new Promise<IdentityApi>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => {
        const api = identityApi();
        if (api) resolve(api);
        else reject(new Error('Google sign-in could not start.'));
      };
      script.onerror = () => reject(new Error('Could not load Google sign-in. Check your connection and retry.'));
      document.head.append(script);
    }).catch((error) => {
      identityLoader = undefined;
      throw error;
    });
  }
  return identityLoader;
}

export function requestCalendarAccess(api: IdentityApi, clientId: string, reconnect: boolean) {
  return new Promise<{ token: string; expiresAt: number }>((resolve, reject) => {
    const client = api.initTokenClient({
      client_id: clientId,
      scope,
      include_granted_scopes: false,
      callback: (response) => {
        if (!response.access_token || !response.scope?.split(/\s+/).includes(scope)) {
          reject(new Error('Google Calendar access was not granted. Try connecting again.'));
          return;
        }
        resolve({ token: response.access_token, expiresAt: Date.now() + Number(response.expires_in ?? 3600) * 1000 });
      },
      error_callback: ({ type }) => {
        reject(new Error(type === 'popup_failed_to_open'
          ? 'Allow pop-ups for this site, then try connecting again.'
          : 'Google sign-in did not finish. Try connecting again.'));
      },
    });
    client.requestAccessToken({ prompt: reconnect ? '' : 'select_account' });
  });
}

export function londonDate(date = new Date()) {
  const parts = Object.fromEntries(dayClock.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function shiftDate(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

function londonMidnight(date: string) {
  const midnight = Date.parse(date);
  const [hour, minute] = timeClock.format(midnight).split(':').map(Number);
  return midnight - (hour * 60 + minute) * 60_000;
}

export function daySlots(date: string) {
  const start = londonMidnight(date);
  const end = londonMidnight(shiftDate(date, 1));
  const slots = Array.from({ length: (end - start) / slotMs }, (_, index) => {
    const instant = start + index * slotMs;
    return { start: instant, end: instant + slotMs, time: timeClock.format(instant) };
  });
  const counts = new Map<string, number>();
  for (const slot of slots) counts.set(slot.time, (counts.get(slot.time) ?? 0) + 1);
  const zoneClock = new Intl.DateTimeFormat('en-GB', { timeZone: CALENDAR_ZONE, timeZoneName: 'short' });
  return {
    start,
    end,
    slots: slots.map((slot) => ({
      ...slot,
      label: counts.get(slot.time) === 1 ? slot.time : `${slot.time} ${zoneClock.formatToParts(slot.start).find((part) => part.type === 'timeZoneName')?.value ?? ''}`,
    })),
  };
}

interface EventTime { dateTime?: string; date?: string }

export interface CalendarEvent {
  id: string;
  summary?: string;
  htmlLink?: string;
  start: EventTime;
  end: EventTime;
  transparency?: 'transparent' | 'opaque';
  status?: string;
  extendedProperties?: { private?: Record<string, string> };
}

export function eventRange(event: CalendarEvent) {
  const start = event.start.dateTime ? Date.parse(event.start.dateTime) : londonMidnight(event.start.date ?? '');
  const end = event.end.dateTime ? Date.parse(event.end.dateTime) : londonMidnight(event.end.date ?? '');
  return { start, end };
}

export function overlaps(event: CalendarEvent, start: number, end: number) {
  const range = eventRange(event);
  return event.transparency !== 'transparent' && range.start < end && range.end > start;
}

export function timeLabel(instant: number) {
  return timeClock.format(instant);
}

export function eventLink(link?: string) {
  return link && /^https:\/\/(calendar\.google\.com\/|www\.google\.com\/calendar\/)/.test(link) ? link : undefined;
}

export class CalendarApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function googleRequest<T>(token: string, url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...options.headers },
  });
  if (response.ok) return response.json() as Promise<T>;
  const body = await response.json().catch(() => null);
  const status = response.status;
  const accessNotConfigured = body?.error?.errors?.some(({ reason }: { reason: string }) => reason === 'accessNotConfigured') ||
    body?.error?.details?.some(({ reason }: { reason: string }) => reason === 'SERVICE_DISABLED');
  throw new CalendarApiError(status, status === 401
    ? 'Calendar access expired. Reconnect Google Calendar to continue.'
    : accessNotConfigured
      ? 'The Google Calendar API needs to be enabled for Mastermind.'
      : status === 403
        ? 'Google did not allow this action. Check that you granted access to your calendar.'
        : 'Google Calendar could not complete the request. Try again.');
}

export async function listCalendarEvents(token: string, start: number, end: number, signal?: AbortSignal) {
  const url = new URL(eventsUrl);
  url.search = new URLSearchParams({
    timeMin: new Date(start).toISOString(),
    timeMax: new Date(end).toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    timeZone: CALENDAR_ZONE,
    maxResults: '250',
    fields: 'nextPageToken,items(id,summary,htmlLink,start,end,status,transparency,extendedProperties/private)',
  }).toString();
  const events: CalendarEvent[] = [];
  let nextPageToken: string | undefined;
  do {
    if (nextPageToken) url.searchParams.set('pageToken', nextPageToken);
    const page = await googleRequest<{ items?: CalendarEvent[]; nextPageToken?: string }>(token, url.toString(), { signal });
    events.push(...(page.items ?? []).filter((event) => event.status !== 'cancelled' && event.start && event.end));
    nextPageToken = page.nextPageToken;
  } while (nextPageToken);
  return events;
}

export async function addCalendarEvent(token: string, event: {
  id: string;
  title: string;
  start: number;
  duration: number;
  task?: { projectId: string; key: string };
}) {
  const end = event.start + event.duration * 60_000;
  const eventUrl = `${eventsUrl}/${event.id}`;
  // Event IDs are supplied by Mastermind so an ambiguous retry cannot create a second block.
  try {
    return await googleRequest<CalendarEvent>(token, `${eventsUrl}?sendUpdates=none`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: event.id,
        summary: event.title,
        start: { dateTime: new Date(event.start).toISOString(), timeZone: CALENDAR_ZONE },
        end: { dateTime: new Date(end).toISOString(), timeZone: CALENDAR_ZONE },
        visibility: 'private',
        ...(event.task && { extendedProperties: { private: {
          mastermindProject: event.task.projectId, mastermindKpi: event.task.key,
        } } }),
      }),
    });
  } catch (error) {
    if (error instanceof CalendarApiError && error.status === 409) {
      return googleRequest<CalendarEvent>(token, eventUrl);
    }
    throw error;
  }
}
