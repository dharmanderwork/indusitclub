export interface ClientSelector {
  raw: string;
  tenantId: number | null;
  slug: string;
}

const DEFAULT_CLIENT_ID = 'indusfitclub';
const DEFAULT_SUPER_ADMIN_EMAIL = 'dharmander832@gmail.com';

export function parseClientSelector(rawValue?: string | null): ClientSelector {
  const cleaned = (rawValue ?? '').trim();
  if (!cleaned) {
    return { raw: DEFAULT_CLIENT_ID, tenantId: null, slug: DEFAULT_CLIENT_ID };
  }
  if (/^\d+$/.test(cleaned)) {
    const parsed = Number.parseInt(cleaned, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return { raw: cleaned, tenantId: parsed, slug: DEFAULT_CLIENT_ID };
    }
  }
  return {
    raw: cleaned.toLowerCase(),
    tenantId: null,
    slug: cleaned.toLowerCase(),
  };
}

export function getActiveClientSelector(): ClientSelector {
  return parseClientSelector(process.env.GYM_CLIENT_ID);
}

export function isSuperAdminEmail(
  email: string,
  envSuperAdmins: string | undefined = process.env.SUPER_ADMIN_EMAILS,
): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const allowlist = new Set<string>([DEFAULT_SUPER_ADMIN_EMAIL]);
  if (envSuperAdmins) {
    for (const entry of envSuperAdmins.split(',')) {
      const cleaned = entry.trim().toLowerCase();
      if (cleaned) allowlist.add(cleaned);
    }
  }
  return allowlist.has(normalized);
}

export function resolveSiteBaseUrl(tenantDomain?: string): string {
  const envUrl = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  const cleanDomain = (tenantDomain ?? 'indusfitclub.com')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  return `https://${cleanDomain}`;
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
