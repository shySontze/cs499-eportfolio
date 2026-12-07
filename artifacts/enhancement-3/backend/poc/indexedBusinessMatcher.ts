import type { CandidateRecord, ExistingBusinessIdentity, MatchOutcome } from './matchBusiness';

/**
 * Weighted, conservative identity matching. A business name alone or an email alone
 * never establishes identity. The decision threshold deliberately requires a
 * matching normalized name plus a verified phone or website signal.
 *
 * Index construction: O(N) space/time. Per candidate: expected O(1 + K), where K
 * is the number of existing businesses with the same normalized name. Pathological
 * name collisions remain O(N), intentionally preserving correctness.
 */
export const MATCH_WEIGHTS = Object.freeze({ name: 40, phone: 35, website: 35, email: 10 });
export const DUPLICATE_THRESHOLD = 75;

type ScoredMatch = {
  business: ExistingBusinessIdentity;
  score: number;
  phoneMatch: boolean;
  websiteMatch: boolean;
};

export class IndexedBusinessMatcher {
  private readonly byName = new Map<string, ExistingBusinessIdentity[]>();

  constructor(existing: readonly ExistingBusinessIdentity[]) {
    for (const business of existing) this.add(business);
  }

  add(business: ExistingBusinessIdentity): void {
    const list = this.byName.get(business.normalizedName);
    if (list) list.push(business);
    else this.byName.set(business.normalizedName, [business]);
  }

  /** Same return contract as matchBusinessConservative for drop-in integration. */
  match(candidate: CandidateRecord): MatchOutcome {
    const nameMatches = this.byName.get(candidate.normalizedName);
    if (!nameMatches?.length) return { status: 'created' };

    const matches: ScoredMatch[] = [];
    for (const business of nameMatches) {
      const phoneMatch = Boolean(candidate.normalizedPhone && business.normalizedPhone &&
        candidate.normalizedPhone === business.normalizedPhone);
      const websiteMatch = Boolean(candidate.normalizedWebsite && business.normalizedWebsite &&
        candidate.normalizedWebsite === business.normalizedWebsite);
      const emailMatch = Boolean(candidate.normalizedEmail && business.normalizedEmail &&
        candidate.normalizedEmail === business.normalizedEmail);
      const score = MATCH_WEIGHTS.name +
        (phoneMatch ? MATCH_WEIGHTS.phone : 0) +
        (websiteMatch ? MATCH_WEIGHTS.website : 0) +
        (emailMatch ? MATCH_WEIGHTS.email : 0);

      // Email is supporting evidence, not an identity anchor. A score above the
      // threshold without a phone/website anchor would still be insufficient.
      if ((phoneMatch || websiteMatch) && score >= DUPLICATE_THRESHOLD) {
        matches.push({ business, score, phoneMatch, websiteMatch });
      }
    }

    if (!matches.length) return { status: 'created' };
    // Even a higher scoring candidate must not silently disambiguate two
    // records that share verified identifiers: require human review.
    if (matches.length > 1) {
      return { status: 'held', reason: 'multiple_ambiguous_matches' };
    }

    const { business, phoneMatch, websiteMatch } = matches[0];
    if (phoneMatch && candidate.normalizedWebsite && business.normalizedWebsite &&
        candidate.normalizedWebsite !== business.normalizedWebsite) {
      return { status: 'held', reason: 'conflicting_website_for_matched_phone', matchedBusinessId: business.id };
    }
    if (websiteMatch && candidate.normalizedPhone && business.normalizedPhone &&
        candidate.normalizedPhone !== business.normalizedPhone) {
      return { status: 'held', reason: 'conflicting_phone_for_matched_website', matchedBusinessId: business.id };
    }
    return { status: 'duplicate', reason: 'duplicate_business', matchedBusinessId: business.id };
  }
}
