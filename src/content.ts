import defaultContentJson from './data/content.json';
import original from './data/original.json';

type PillarItem = {
  title: string;
  description: string;
};

export type SiteContent = {
  hero: {
    badge: string;
    titleLine1: string;
    titleLine2: string;
    subtitle: string;
    primaryButton: string;
    secondaryButton: string;
  };
  pillars: {
    title: string;
    titleHighlight: string;
    subtitle: string;
    items: [PillarItem, PillarItem, PillarItem];
  };
  aiSection: {
    title: string;
    description: string;
    bullets: [string, string, string];
    button: string;
  };
  footer: {
    description: string;
    copyright: string;
  };
};

export const defaultContent: SiteContent = {
  ...defaultContentJson,
  footer: {
    ...defaultContentJson.footer,
    copyright: '\u00a9 2026 UXpats. All rights reserved.',
  },
} as SiteContent;

const asString = (value: unknown, fallback: string) =>
  typeof value === 'string' && value.trim().length > 0 ? value : fallback;

const asObject = (value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asStringTuple = (
  value: unknown,
  fallback: SiteContent['aiSection']['bullets'],
): SiteContent['aiSection']['bullets'] => {
  if (!Array.isArray(value)) {
    return fallback;
  }

  return fallback.map((item, index) => asString(value[index], item)) as SiteContent['aiSection']['bullets'];
};

const normalizePillarItems = (value: unknown): SiteContent['pillars']['items'] => {
  const fallback = defaultContent.pillars.items;

  if (!Array.isArray(value)) {
    return fallback;
  }

  return fallback.map((item, index) => {
    const candidate = asObject(value[index]);
    return {
      title: asString(candidate.title, item.title),
      description: asString(candidate.description, item.description),
    };
  }) as SiteContent['pillars']['items'];
};

// Upgrade the original seed copy without writing to the CMS or replacing custom text.
function upgradeSeed(value: unknown, old: unknown, next: unknown): unknown {
  if (typeof old === 'string') return value === old ? next : value;
  if (Array.isArray(old) && Array.isArray(value) && Array.isArray(next)) {
    return value.map((v, i) => upgradeSeed(v, old[i], next[i]));
  }
  if (old && typeof old === 'object' && value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, v]) =>
      [key, upgradeSeed(v, asObject(old)[key], asObject(next)[key])]));
  }
  return value;
}

export const normalizeContent = (value: unknown): SiteContent => {
  const data = asObject(upgradeSeed(value, original, defaultContent));
  const hero = asObject(data.hero);
  const pillars = asObject(data.pillars);
  const aiSection = asObject(data.aiSection);
  const footer = asObject(data.footer);

  return {
    hero: {
      badge: asString(hero.badge, defaultContent.hero.badge),
      titleLine1: asString(hero.titleLine1, defaultContent.hero.titleLine1),
      titleLine2: asString(hero.titleLine2, defaultContent.hero.titleLine2),
      subtitle: asString(hero.subtitle, defaultContent.hero.subtitle),
      primaryButton: asString(hero.primaryButton, defaultContent.hero.primaryButton),
      secondaryButton: asString(hero.secondaryButton, defaultContent.hero.secondaryButton),
    },
    pillars: {
      title: asString(pillars.title, defaultContent.pillars.title),
      titleHighlight: asString(pillars.titleHighlight, defaultContent.pillars.titleHighlight),
      subtitle: asString(pillars.subtitle, defaultContent.pillars.subtitle),
      items: normalizePillarItems(pillars.items),
    },
    aiSection: {
      title: asString(aiSection.title, defaultContent.aiSection.title),
      description: asString(aiSection.description, defaultContent.aiSection.description),
      bullets: asStringTuple(aiSection.bullets, defaultContent.aiSection.bullets),
      button: asString(aiSection.button, defaultContent.aiSection.button),
    },
    footer: {
      description: asString(footer.description, defaultContent.footer.description),
      copyright: asString(footer.copyright, defaultContent.footer.copyright),
    },
  };
};
