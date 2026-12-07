import type { BusinessModel } from '@/models/business.model';

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePhone(phone?: string | null): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    digits = digits.slice(1);
  }
  return digits.length >= 7 ? digits : null;
}

export function normalizeWebsite(website?: string | null): string | null {
  if (!website) return null;
  let cleaned = website.trim().toLowerCase();
  if (!/^https?:\/\//i.test(cleaned)) {
    cleaned = 'http://' + cleaned;
  }
  try {
    const url = new URL(cleaned);
    let host = url.hostname.toLowerCase();
    if (host.startsWith('www.')) {
      host = host.slice(4);
    }
    return host || null;
  } catch {
    let host = cleaned.replace(/^https?:\/\//i, '').split('/')[0].split('?')[0];
    if (host.startsWith('www.')) {
      host = host.slice(4);
    }
    return host || null;
  }
}

export function normalizeEmail(email?: string | null): string | null {
  if (!email) return null;
  const trimmed = email.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : null;
}

export function isValidEmail(email?: string | null): boolean {
  if (!email) return false;
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email.trim());
}

export function isValidHttpUrl(website?: string | null): boolean {
  if (!website) return false;
  const trimmed = website.trim();
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    // If lacks protocol but is a plausible hostname like example.com
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?::\d+)?(?:\/.*)?$/.test(trimmed)) {
      try {
        const url2 = new URL('http://' + trimmed);
        return url2.protocol === 'http:' || url2.protocol === 'https:';
      } catch {
        return false;
      }
    }
    return false;
  }
}

export interface CandidateRecord {
  name: string;
  phone?: string | null;
  website?: string | null;
  email?: string | null;
  category: string;
  city?: string | null;
  state?: string | null;
  normalizedName: string;
  normalizedPhone: string | null;
  normalizedWebsite: string | null;
  normalizedEmail: string | null;
}

export type MatchOutcome =
  | { status: 'created'; reason?: null; matchedBusinessId?: null }
  | { status: 'duplicate'; reason: string; matchedBusinessId: string }
  | { status: 'held'; reason: string; matchedBusinessId?: string | null };

export interface ExistingBusinessIdentity {
  id: string;
  name: string;
  normalizedName: string;
  normalizedPhone: string | null;
  normalizedWebsite: string | null;
  normalizedEmail: string | null;
  archived?: boolean;
}

/**
 * Matches an incoming record conservatively:
 * Rule: normalized name + normalized phone OR normalized name + normalized website.
 * - Exact match returns duplicate
 * - Ambiguous / conflicting matches return held
 * - No match returns created
 */
export function matchBusinessConservative(
  candidate: CandidateRecord,
  existingList: ExistingBusinessIdentity[],
): MatchOutcome {
  const nameMatches = existingList.filter(
    (b) => b.normalizedName === candidate.normalizedName,
  );

  if (nameMatches.length === 0) {
    return { status: 'created' };
  }

  // Filter candidates matching name + phone OR name + website
  const matchingEntities: {
    business: ExistingBusinessIdentity;
    phoneMatch: boolean;
    websiteMatch: boolean;
  }[] = [];

  for (const existing of nameMatches) {
    const phoneMatch = Boolean(
      candidate.normalizedPhone &&
        existing.normalizedPhone &&
        candidate.normalizedPhone === existing.normalizedPhone,
    );
    const websiteMatch = Boolean(
      candidate.normalizedWebsite &&
        existing.normalizedWebsite &&
        candidate.normalizedWebsite === existing.normalizedWebsite,
    );

    if (phoneMatch || websiteMatch) {
      matchingEntities.push({ business: existing, phoneMatch, websiteMatch });
    }
  }

  if (matchingEntities.length === 0) {
    // Has same name, but neither phone nor website matched
    return { status: 'created' };
  }

  if (matchingEntities.length > 1) {
    // Multiple distinct businesses matched
    return {
      status: 'held',
      reason: 'multiple_ambiguous_matches',
    };
  }

  const { business: matched, phoneMatch, websiteMatch } = matchingEntities[0];

  // Check for conflicts:
  // If matched on phone, but both have websites and they differ
  if (
    phoneMatch &&
    candidate.normalizedWebsite &&
    matched.normalizedWebsite &&
    candidate.normalizedWebsite !== matched.normalizedWebsite
  ) {
    return {
      status: 'held',
      reason: 'conflicting_website_for_matched_phone',
      matchedBusinessId: matched.id,
    };
  }

  // If matched on website, but both have phones and they differ
  if (
    websiteMatch &&
    candidate.normalizedPhone &&
    matched.normalizedPhone &&
    candidate.normalizedPhone !== matched.normalizedPhone
  ) {
    return {
      status: 'held',
      reason: 'conflicting_phone_for_matched_website',
      matchedBusinessId: matched.id,
    };
  }

  // Exact repeat
  return {
    status: 'duplicate',
    reason: 'duplicate_business',
    matchedBusinessId: matched.id,
  };
}

