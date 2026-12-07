import { test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import {
  matchBusinessConservative,
  normalizeName, normalizePhone, normalizeWebsite, normalizeEmail,
  type CandidateRecord, type ExistingBusinessIdentity,
} from '@/poc/matchBusiness';
import { IndexedBusinessMatcher, DUPLICATE_THRESHOLD, MATCH_WEIGHTS } from '@/poc/indexedBusinessMatcher';

function business(id: string, name: string, phone: string | null, website: string | null, email: string | null = null): ExistingBusinessIdentity {
  return { id, name, normalizedName: normalizeName(name), normalizedPhone: normalizePhone(phone), normalizedWebsite: normalizeWebsite(website), normalizedEmail: normalizeEmail(email) };
}
function candidate(name: string, phone: string | null, website: string | null, email: string | null = null): CandidateRecord {
  return { name, category: 'auto_detailing', phone, website, email, normalizedName: normalizeName(name), normalizedPhone: normalizePhone(phone), normalizedWebsite: normalizeWebsite(website), normalizedEmail: normalizeEmail(email) };
}

test('algorithm: score threshold requires an identity anchor, not merely an email', () => {
  assert.equal(DUPLICATE_THRESHOLD, MATCH_WEIGHTS.name + MATCH_WEIGHTS.phone);
  const matcher = new IndexedBusinessMatcher([business('a','Apex','2065551000','apex.com','hello@apex.com')]);
  assert.deepEqual(matcher.match(candidate('Apex', '2065552000', 'another.com','hello@apex.com')), {status:'created'});
  assert.deepEqual(matcher.match(candidate('Apex', '2065551000', 'apex.com')), {status:'duplicate',reason:'duplicate_business',matchedBusinessId:'a'});
});

test('algorithm: conflicts are held and never automatically merged', () => {
  const matcher = new IndexedBusinessMatcher([business('a','Apex','2065551000','apex.com')]);
  assert.deepEqual(matcher.match(candidate('Apex','2065551000','other.com')), {status:'held',reason:'conflicting_website_for_matched_phone',matchedBusinessId:'a'});
  assert.deepEqual(matcher.match(candidate('Apex','2065552000','apex.com')), {status:'held',reason:'conflicting_phone_for_matched_website',matchedBusinessId:'a'});
});

test('algorithm: multiple matches are held even if one candidate has a higher score', () => {
  const matcher = new IndexedBusinessMatcher([
    business('a','Apex','2065551000','apex.com','hello@apex.com'),
    business('b','APEX','2065551000','other.com'),
  ]);
  assert.deepEqual(matcher.match(candidate('Apex','2065551000','apex.com','hello@apex.com')), {status:'held',reason:'multiple_ambiguous_matches'});
});

test('algorithm: new records are indexed immediately for same-batch deduplication', () => {
  const matcher = new IndexedBusinessMatcher([]);
  const record = business('new','Mobile Shine','2065551000','mobile.com');
  assert.equal(matcher.match(candidate('Mobile Shine','2065551000','mobile.com')).status,'created');
  matcher.add(record);
  assert.deepEqual(matcher.match(candidate('Mobile Shine','2065551000','mobile.com')), {status:'duplicate',reason:'duplicate_business',matchedBusinessId:'new'});
});

test('algorithm: indexed and linear matchers agree across representative inputs', () => {
  const records = [
    business('a','Apex','2065551000','apex.com'),
    business('b','Apex','2065552000','second.com'),
    business('c','Another','2065553000',null),
  ];
  const cases = [
    candidate('Apex','2065551000','apex.com'),
    candidate('Apex','2065551000','wrong.com'),
    candidate('Apex','2065552000','second.com'),
    candidate('Apex','2065558888','new.com'),
    candidate('Another','2065553000',null),
    candidate('Unknown','2065553000',null),
    candidate('Apex','2065552000','apex.com'),
  ];
  const indexed = new IndexedBusinessMatcher(records);
  for (const item of cases) assert.deepEqual(indexed.match(item), matchBusinessConservative(item,records));
});

test('benchmark: indexed lookup versus repeated full-list scan (measured, not timing-asserted)', () => {
  const total = 10000;
  const lookups = 1000;
  const records = Array.from({length: total}, (_, i) => business(`id${i}`,`Shop ${i}`,`206${String(i).padStart(7,'0')}`,`shop${i}.example`));
  const queries = Array.from({length: lookups}, (_, i) => {
    const n = (i * 9973) % total;
    return candidate(`Shop ${n}`,`206${String(n).padStart(7,'0')}`,`shop${n}.example`);
  });
  const startLinear = performance.now();
  const linear = queries.map(q => matchBusinessConservative(q,records));
  const linearMs = performance.now() - startLinear;
  const startIndexed = performance.now();
  const index = new IndexedBusinessMatcher(records);
  const indexed = queries.map(q => index.match(q));
  const indexedMsIncludingBuild = performance.now() - startIndexed;
  assert.deepEqual(indexed,linear);
  console.log(`ALGORITHM_BENCHMARK records=${total} queries=${lookups} linear_ms=${linearMs.toFixed(2)} indexed_ms_including_build=${indexedMsIncludingBuild.toFixed(2)} ratio=${(linearMs/indexedMsIncludingBuild).toFixed(2)}`);
});
