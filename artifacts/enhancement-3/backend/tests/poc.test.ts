import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { bootstrapApplication } from '@/infrastructure/runtime/startServer';
import { BusinessModel } from '@/models/business.model';
import { EmailSuppressionModel } from '@/models/emailSuppression.model';
import { AudienceModel } from '@/models/audience.model';
import { AudienceMemberModel } from '@/models/audienceMember.model';
import { CampaignModel } from '@/models/campaign.model';
import { CampaignAudienceModel } from '@/models/campaignAudience.model';
import { ImportBatchModel } from '@/models/importBatch.model';
import { ImportRowModel } from '@/models/importRow.model';
import { CampaignExportModel } from '@/models/campaignExport.model';
import { BusinessContactModel } from '@/models/businessContact.model';

async function setupServer() {
  const deps = await bootstrapApplication({ startListening: false });
  const server = http.createServer(deps.app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const close = async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (deps.database.enabled) {
      await deps.database.close();
    }
  };

  return { baseUrl, close, deps };
}

async function cleanDatabase() {
  await CampaignExportModel.destroy({ where: {}, truncate: true, cascade: true });
  await CampaignAudienceModel.destroy({ where: {}, truncate: true, cascade: true });
  await CampaignModel.destroy({ where: {}, truncate: true, cascade: true });
  await AudienceMemberModel.destroy({ where: {}, truncate: true, cascade: true });
  await AudienceModel.destroy({ where: {}, truncate: true, cascade: true });
  await EmailSuppressionModel.destroy({ where: {}, truncate: true, cascade: true });
  await ImportRowModel.destroy({ where: {}, truncate: true, cascade: true });
  await ImportBatchModel.destroy({ where: {}, truncate: true, cascade: true });
  await BusinessContactModel.destroy({ where: {}, truncate: true, cascade: true });
  await BusinessModel.destroy({ where: {}, truncate: true, cascade: true });
}

test('POC Verification Test Suite (T01 - T09)', async (t) => {
  const { baseUrl, close } = await setupServer();

  try {
    // ----------------------------------------------------
    // T01: Import
    // Three valid rows create three businesses; invalid row gets explicit rejection and does not roll back valid rows.
    // ----------------------------------------------------
    await t.test('T01: CSV import isolates invalid rows and creates businesses', async () => {
      await cleanDatabase();

      const csvData = [
        'name,phone,website,email,category,city,state',
        'Apex Auto Spa,(206) 555-0101,https://apexautospa.com,contact@apexautospa.com,auto_detailing,Seattle,WA',
        'Blue Wave Tints,206-555-0102,,info@bluewave.com,other,Bellevue,WA',
        'Cascade Clean,,https://cascadeclean.net,,unknown,Redmond,WA',
        ',,,,invalid_category,,' // Invalid row: missing name, invalid category, no phone/website
      ].join('\n');

      const formData = new FormData();
      formData.append('file', new Blob([csvData], { type: 'text/csv' }), 'prospects_t01.csv');

      const res = await fetch(`${baseUrl}/api/imports`, {
        method: 'POST',
        body: formData,
      });

      assert.equal(res.status, 200, `Import failed: ${await res.clone().text()}`);
      const data = await res.json();

      assert.equal(data.batch.rowCount, 4);
      assert.equal(data.batch.createdCount, 3);
      assert.equal(data.batch.rejectedCount, 1);
      assert.equal(data.batch.duplicateCount, 0);
      assert.equal(data.batch.heldCount, 0);

      const businesses = await BusinessModel.findAll({ order: [['name', 'ASC']] });
      assert.equal(businesses.length, 3, 'Three valid businesses should be created');

      const apex = businesses.find((b) => b.name === 'Apex Auto Spa');
      assert.ok(apex);
      assert.equal(apex.qualification, 'eligible', 'auto_detailing should map to eligible');

      const blue = businesses.find((b) => b.name === 'Blue Wave Tints');
      assert.ok(blue);
      assert.equal(blue.qualification, 'ineligible', 'other should map to ineligible');

      const cascade = businesses.find((b) => b.name === 'Cascade Clean');
      assert.ok(cascade);
      assert.equal(cascade.qualification, 'unresolved', 'unknown should map to unresolved');

      // Verify rejected row in import_rows
      const rejectedRow = await ImportRowModel.findOne({ where: { status: 'rejected' } });
      assert.ok(rejectedRow);
      assert.equal(rejectedRow.rowNumber, 4);
      assert.equal(rejectedRow.reason, 'missing_name');
    });

    // ----------------------------------------------------
    // T02: Repeated CSV
    // Same file creates zero additional businesses; prior manual correction and archived status persist.
    // ----------------------------------------------------
    await t.test('T02: Repeated CSV import creates 0 new businesses and preserves manual edits', async () => {
      // Find Apex and apply manual edit + archive
      const apex = await BusinessModel.findOne({ where: { name: 'Apex Auto Spa' } });
      assert.ok(apex);

      apex.qualification = 'ineligible'; // manual override
      apex.archived = true;              // manually archived
      apex.phone = '(206) 555-9999';     // manually edited phone
      await apex.save();

      const csvData = [
        'name,phone,website,email,category,city,state',
        'Apex Auto Spa,(206) 555-0101,https://apexautospa.com,contact@apexautospa.com,auto_detailing,Seattle,WA',
        'Blue Wave Tints,206-555-0102,,info@bluewave.com,other,Bellevue,WA',
        'Cascade Clean,,https://cascadeclean.net,,unknown,Redmond,WA',
      ].join('\n');

      const formData = new FormData();
      formData.append('file', new Blob([csvData], { type: 'text/csv' }), 'prospects_t02.csv');

      const res = await fetch(`${baseUrl}/api/imports`, {
        method: 'POST',
        body: formData,
      });

      assert.equal(res.status, 200, `HTTP response: ${await res.clone().text()}`);
      const data = await res.json();

      assert.equal(data.batch.createdCount, 0, 'Zero additional businesses created');
      assert.equal(data.batch.duplicateCount, 3, 'Three rows recognized as duplicates');

      // Verify Apex manual edits persisted
      const reloadedApex = await BusinessModel.findByPk(apex.id);
      assert.ok(reloadedApex);
      assert.equal(reloadedApex.qualification, 'ineligible', 'Manual qualification override must persist');
      assert.equal(reloadedApex.archived, true, 'Archived status must not be unarchived by import');
      assert.equal(reloadedApex.phone, '(206) 555-9999', 'Edited phone must persist');
    });

    // ----------------------------------------------------
    // T03: Edit
    // Edits survive reload; invalid email rejected; archive/restore works.
    // ----------------------------------------------------
    await t.test('T03: Edit business survives reload, invalid email rejected, archive/restore works', async () => {
      const cascade = await BusinessModel.findOne({ where: { name: 'Cascade Clean' } });
      assert.ok(cascade);

      // 1. Valid update
      const updateRes = await fetch(`${baseUrl}/api/businesses/${cascade.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'hello@cascadeclean.net',
          qualification: 'eligible',
          dnc: true,
        }),
      });
      assert.equal(updateRes.status, 200);
      const updatedData = await updateRes.json();
      assert.equal(updatedData.business.email, 'hello@cascadeclean.net');
      assert.equal(updatedData.business.qualification, 'eligible');
      assert.equal(updatedData.business.dnc, true);

      // Verify persistence via GET
      const getRes = await fetch(`${baseUrl}/api/businesses/${cascade.id}`);
      assert.equal(getRes.status, 200);
      const fetched = await getRes.json();
      assert.equal(fetched.business.email, 'hello@cascadeclean.net');

      // 2. Invalid email rejected with 400
      const badEmailRes = await fetch(`${baseUrl}/api/businesses/${cascade.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-a-valid-email' }),
      });
      assert.equal(badEmailRes.status, 400);
      const badData = await badEmailRes.json();
      assert.equal(badData.error.code, 'invalid_email');

      // 3. Archive / Restore
      const archiveRes = await fetch(`${baseUrl}/api/businesses/${cascade.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: true }),
      });
      assert.equal(archiveRes.status, 200);
      assert.equal((await archiveRes.json()).business.archived, true);

      const restoreRes = await fetch(`${baseUrl}/api/businesses/${cascade.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: false }),
      });
      assert.equal(restoreRes.status, 200);
      assert.equal((await restoreRes.json()).business.archived, false);
    });

    // ----------------------------------------------------
    // T04: Audience
    // Zero-member audience allowed; duplicate member ID stored once; archived member still in membership.
    // ----------------------------------------------------
    await t.test('T04: Audience creation rules', async () => {
      // 1. Zero-member audience allowed
      const emptyAudienceRes = await fetch(`${baseUrl}/api/audiences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Empty Audience', businessIds: [] }),
      });
      assert.equal(emptyAudienceRes.status, 201);
      const emptyData = await emptyAudienceRes.json();
      assert.equal(emptyData.audience.memberCount, 0);

      // 2. Duplicate member ID stored once
      const cascade = await BusinessModel.findOne({ where: { name: 'Cascade Clean' } });
      const apex = await BusinessModel.findOne({ where: { name: 'Apex Auto Spa' } }); // apex is archived
      assert.ok(cascade && apex);

      const dupAudienceRes = await fetch(`${baseUrl}/api/audiences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Northwest Detailers',
          businessIds: [cascade.id, cascade.id, apex.id],
        }),
      });
      assert.equal(dupAudienceRes.status, 201);
      const dupData = await dupAudienceRes.json();
      assert.equal(dupData.audience.memberCount, 2, 'Duplicate cascade.id must be stored once');
      assert.ok(dupData.audience.businessIds.includes(apex.id), 'Archived member still in membership');
    });

    // ----------------------------------------------------
    // T05: Campaign
    // Multiple audiences selectable; overlapping members do not duplicate in preview.
    // ----------------------------------------------------
    await t.test('T05: Campaign with overlapping audiences deduplicates in preview', async () => {
      const b1 = await BusinessModel.create({
        name: 'Shop 1',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'shop1@example.com',
        phone: '111-222-3333',
        normalizedName: 'shop 1',
        normalizedPhone: '1112223333',
        normalizedEmail: 'shop1@example.com',
      });
      const b2 = await BusinessModel.create({
        name: 'Shop 2',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'shop2@example.com',
        phone: '111-222-4444',
        normalizedName: 'shop 2',
        normalizedPhone: '1112224444',
        normalizedEmail: 'shop2@example.com',
      });
      const b3 = await BusinessModel.create({
        name: 'Shop 3',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'shop3@example.com',
        phone: '111-222-5555',
        normalizedName: 'shop 3',
        normalizedPhone: '1112225555',
        normalizedEmail: 'shop3@example.com',
      });

      // Audience A has [b1, b2]
      const audARes = await fetch(`${baseUrl}/api/audiences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Audience A', businessIds: [b1.id, b2.id] }),
      });
      const audA = (await audARes.json()).audience;

      // Audience B has [b2, b3] (b2 overlaps)
      const audBRes = await fetch(`${baseUrl}/api/audiences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Audience B', businessIds: [b2.id, b3.id] }),
      });
      const audB = (await audBRes.json()).audience;

      // Create campaign linking Audience A and B
      const campRes = await fetch(`${baseUrl}/api/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Fall Promo', audienceIds: [audA.id, audB.id] }),
      });
      assert.equal(campRes.status, 201);
      const camp = (await campRes.json()).campaign;

      // Preview campaign
      const previewRes = await fetch(`${baseUrl}/api/campaigns/${camp.id}/preview`);
      assert.equal(previewRes.status, 200);
      const preview = await previewRes.json();

      assert.equal(preview.totalAudienceMembers, 3, 'Total unique members should be 3');
      assert.equal(preview.eligibleCount, 3, 'Eligible count should be 3');
      assert.equal(preview.recipients.length, 3);
    });

    // ----------------------------------------------------
    // T06: Suppression
    // Archived, unqualified, DNC, missing/invalid email, globally suppressed excluded; one normalized email exported once.
    // ----------------------------------------------------
    await t.test('T06: Suppression and exclusion rules at preview/export', async () => {
      await cleanDatabase();

      // Setup 8 businesses testing every exclusion reason:
      const bArchived = await BusinessModel.create({
        name: 'Archived Shop',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'archived@example.com',
        phone: '206-111-0001',
        normalizedName: 'archived shop',
        normalizedPhone: '2061110001',
        normalizedEmail: 'archived@example.com',
        archived: true,
      });

      const bUnqualified = await BusinessModel.create({
        name: 'Unqualified Shop',
        category: 'other',
        qualification: 'ineligible',
        email: 'unqualified@example.com',
        phone: '206-111-0002',
        normalizedName: 'unqualified shop',
        normalizedPhone: '2061110002',
        normalizedEmail: 'unqualified@example.com',
      });

      const bDnc = await BusinessModel.create({
        name: 'DNC Shop',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'dnc@example.com',
        phone: '206-111-0003',
        normalizedName: 'dnc shop',
        normalizedPhone: '2061110003',
        normalizedEmail: 'dnc@example.com',
        dnc: true,
      });

      const bNoEmail = await BusinessModel.create({
        name: 'No Email Shop',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: null,
        phone: '206-111-0004',
        normalizedName: 'no email shop',
        normalizedPhone: '2061110004',
        normalizedEmail: null,
      });

      const bBadEmail = await BusinessModel.create({
        name: 'Bad Email Shop',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'invalid-email-address',
        phone: '206-111-0005',
        normalizedName: 'bad email shop',
        normalizedPhone: '2061110005',
        normalizedEmail: 'invalid-email-address',
      });

      const bSuppressed = await BusinessModel.create({
        name: 'Suppressed Shop',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'OptOut@Example.Com',
        phone: '206-111-0006',
        normalizedName: 'suppressed shop',
        normalizedPhone: '2061110006',
        normalizedEmail: 'optout@example.com',
      });

      // Add to global suppression
      await fetch(`${baseUrl}/api/suppressions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'optout@example.com' }),
      });

      const bDup1 = await BusinessModel.create({
        name: 'Duplicate Email Shop 1',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'shared@example.com',
        phone: '206-111-0007',
        normalizedName: 'duplicate email shop 1',
        normalizedPhone: '2061110007',
        normalizedEmail: 'shared@example.com',
      });

      const bDup2 = await BusinessModel.create({
        name: 'Duplicate Email Shop 2',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'SHARED@example.com',
        phone: '206-111-0008',
        normalizedName: 'duplicate email shop 2',
        normalizedPhone: '2061110008',
        normalizedEmail: 'shared@example.com',
      });

      const bEligible = await BusinessModel.create({
        name: 'Eligible Shop',
        category: 'auto_detailing',
        qualification: 'eligible',
        email: 'winner@example.com',
        phone: '206-111-0009',
        normalizedName: 'eligible shop',
        normalizedPhone: '2061110009',
        normalizedEmail: 'winner@example.com',
      });

      // Create audience with all 9 businesses
      const audRes = await fetch(`${baseUrl}/api/audiences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'All Test Businesses',
          businessIds: [
            bArchived.id,
            bUnqualified.id,
            bDnc.id,
            bNoEmail.id,
            bBadEmail.id,
            bSuppressed.id,
            bDup1.id,
            bDup2.id,
            bEligible.id,
          ],
        }),
      });
      const aud = (await audRes.json()).audience;

      const campRes = await fetch(`${baseUrl}/api/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Exclusion Test Campaign', audienceIds: [aud.id] }),
      });
      const camp = (await campRes.json()).campaign;

      const previewRes = await fetch(`${baseUrl}/api/campaigns/${camp.id}/preview`);
      const preview = await previewRes.json();

      assert.equal(preview.excludedCounts.archived, 1, '1 archived');
      assert.equal(preview.excludedCounts.unqualified, 1, '1 unqualified');
      assert.equal(preview.excludedCounts.dnc, 1, '1 dnc');
      assert.equal(preview.excludedCounts.missing_email, 1, '1 missing email');
      assert.equal(preview.excludedCounts.invalid_email, 1, '1 invalid email');
      assert.equal(preview.excludedCounts.suppressed, 1, '1 suppressed');
      assert.equal(preview.excludedCounts.duplicate_email, 1, '1 duplicate email');

      // Eligible recipients: bDup1 (or bDup2 first) + bEligible = 2 eligible
      assert.equal(preview.eligibleCount, 2);
      assert.equal(preview.recipients.length, 2);
    });

    // ----------------------------------------------------
    // T07: Freshness
    // Suppress or archive after preview; next export reflects change.
    // ----------------------------------------------------
    await t.test('T07: Freshness — changes after preview immediately affect next export', async () => {
      // Find campaign from T06
      const camp = await CampaignModel.findOne({ where: { name: 'Exclusion Test Campaign' } });
      assert.ok(camp);

      // Initially 2 eligible recipients
      let previewRes = await fetch(`${baseUrl}/api/campaigns/${camp.id}/preview`);
      let preview = await previewRes.json();
      assert.equal(preview.eligibleCount, 2);

      // Now add 'winner@example.com' to global suppressions
      await fetch(`${baseUrl}/api/suppressions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'winner@example.com' }),
      });

      // Preview again
      previewRes = await fetch(`${baseUrl}/api/campaigns/${camp.id}/preview`);
      preview = await previewRes.json();
      assert.equal(preview.eligibleCount, 1, 'Eligible count should drop to 1 after suppression');
      assert.equal(preview.excludedCounts.suppressed, 2, 'Suppressed count should now be 2');

      // Now archive the remaining eligible business(es)
      for (const r of preview.recipients) {
        const b = await BusinessModel.findByPk(r.businessId);
        if (b) {
          b.archived = true;
          await b.save();
        }
      }

      // Also ensure any duplicate email business is archived so none can become eligible
      const dup2 = await BusinessModel.findOne({ where: { name: 'Duplicate Email Shop 2' } });
      if (dup2) {
        dup2.archived = true;
        await dup2.save();
      }

      // Preview again: 0 eligible recipients
      previewRes = await fetch(`${baseUrl}/api/campaigns/${camp.id}/preview`);
      preview = await previewRes.json();
      assert.equal(preview.eligibleCount, 0);

      // Export CSV should fail with 400 when 0 eligible recipients
      const exportRes = await fetch(`${baseUrl}/api/campaigns/${camp.id}/export.csv`);
      assert.equal(exportRes.status, 400);
      const exportErr = await exportRes.json();
      assert.equal(exportErr.error.code, 'no_eligible_recipients');
    });

    // ----------------------------------------------------
    // T08: CSV Safety
    // Commas/quotes/newlines round-trip safely; formula-leading content cannot execute.
    // ----------------------------------------------------
    await t.test('T08: CSV safety — escaping and formula injection protection', async () => {
      await cleanDatabase();

      const trickyName = `=cmd|' /C calc'!A0, "Super" \nDetailing`;
      const trickyEmail = `+formula@example.com`;

      const bTricky = await BusinessModel.create({
        name: trickyName,
        category: 'auto_detailing',
        qualification: 'eligible',
        email: trickyEmail,
        phone: '206-555-1234',
        normalizedName: 'cmd c calc a0 super detailing',
        normalizedPhone: '2065551234',
        normalizedEmail: '+formula@example.com',
      });

      const audRes = await fetch(`${baseUrl}/api/audiences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Safety Audience', businessIds: [bTricky.id] }),
      });
      const aud = (await audRes.json()).audience;

      const campRes = await fetch(`${baseUrl}/api/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Safety Campaign', audienceIds: [aud.id] }),
      });
      const camp = (await campRes.json()).campaign;

      const exportRes = await fetch(`${baseUrl}/api/campaigns/${camp.id}/export.csv`);
      assert.equal(exportRes.status, 200);
      assert.equal(exportRes.headers.get('content-type'), 'text/csv; charset=utf-8');

      const csvText = await exportRes.text();
      const lines = csvText.trim().split('\r\n');

      assert.equal(lines[0], 'business_id,business_name,email');

      // The row must contain formula prefix protection (') and quotes escaping ("")
      const rowText = lines.slice(1).join('\n');
      assert.ok(rowText.includes("'=cmd|'"), 'Formula prefix = must be protected with leading single-quote');
      assert.ok(rowText.includes("'+formula"), 'Formula prefix + must be protected with leading single-quote');
      assert.ok(rowText.includes('""Super""'), 'Double quotes must be escaped with double double-quotes');
    });

    // ----------------------------------------------------
    // T09: Integration Flow
    // From a fresh setup: import -> edit -> audience -> campaign -> download works without manual DB manipulation.
    // ----------------------------------------------------
    await t.test('T09: Full end-to-end integration workflow', async () => {
      await cleanDatabase();

      // 1. Import
      const csv = [
        'name,phone,website,email,category,city,state',
        'Emerald Auto Spa,206-555-7777,https://emeraldautospa.com,info@emeraldautospa.com,auto_detailing,Seattle,WA',
        'Rainier Tinting,206-555-8888,https://rainiertinting.com,contact@rainiertinting.com,other,Tacoma,WA',
      ].join('\n');

      const formData = new FormData();
      formData.append('file', new Blob([csv], { type: 'text/csv' }), 'integration.csv');

      const importRes = await fetch(`${baseUrl}/api/imports`, { method: 'POST', body: formData });
      assert.equal(importRes.status, 200, `Import failed: ${await importRes.clone().text()}`);

      const listRes = await fetch(`${baseUrl}/api/businesses?search=Emerald`);
      const listData = await listRes.json();
      assert.equal(listData.items.length, 1);
      const emerald = listData.items[0];

      // 2. Edit Emerald: change email
      const editRes = await fetch(`${baseUrl}/api/businesses/${emerald.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'owner@emeraldautospa.com' }),
      });
      assert.equal(editRes.status, 200);

      // 3. Create Audience
      const audRes = await fetch(`${baseUrl}/api/audiences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Integration Audience', businessIds: [emerald.id] }),
      });
      assert.equal(audRes.status, 201);
      const aud = (await audRes.json()).audience;

      // 4. Create Campaign
      const campRes = await fetch(`${baseUrl}/api/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Integration Campaign', audienceIds: [aud.id] }),
      });
      assert.equal(campRes.status, 201);
      const camp = (await campRes.json()).campaign;

      // 5. Download CSV
      const downloadRes = await fetch(`${baseUrl}/api/campaigns/${camp.id}/export.csv`);
      assert.equal(downloadRes.status, 200);
      const exportedCsv = await downloadRes.text();

      assert.ok(exportedCsv.includes('Emerald Auto Spa'));
      assert.ok(exportedCsv.includes('owner@emeraldautospa.com'));
    });

    // Enhancement One: malformed input and injected failures leave no partial writes.
    await t.test('E01: Reject mixed valid and malformed audience IDs without creating an audience', async () => {
      await cleanDatabase();
      const before = await AudienceModel.count();
      const res = await fetch(`${baseUrl}/api/audiences`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Should not exist', businessIds: ['valid-looking-id', 42] }) });
      assert.equal(res.status, 400);
      assert.equal((await res.json()).error.code, 'invalid_business_ids');
      assert.equal(await AudienceModel.count(), before);
    });

    await t.test('E02: Roll back audience creation when membership persistence fails', async () => {
      await cleanDatabase();
      const business = await BusinessModel.create({ name: 'Rollback Business', category: 'auto_detailing', qualification: 'eligible', archived: false, dnc: false,
        normalizedName: 'rollback business', normalizedPhone: '', normalizedWebsite: '', normalizedEmail: '' });
      AudienceMemberModel.addHook('beforeBulkCreate', 'simulate_failure', () => { throw new Error('test membership write failure'); });
      try {
        const res = await fetch(`${baseUrl}/api/audiences`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Partial audience', businessIds: [business.id] }) });
        assert.equal(res.status, 500);
        assert.equal(await AudienceModel.count(), 0);
        assert.equal(await AudienceMemberModel.count(), 0);
      } finally { AudienceMemberModel.removeHook('beforeBulkCreate', 'simulate_failure'); }
    });

    await t.test('E03: Roll back audience edit when replacement members fail', async () => {
      await cleanDatabase();
      const first = await BusinessModel.create({ name: 'First', category: 'auto_detailing', qualification: 'eligible', archived: false, dnc: false,
        normalizedName: 'first', normalizedPhone: '', normalizedWebsite: '', normalizedEmail: '' });
      const second = await BusinessModel.create({ name: 'Second', category: 'auto_detailing', qualification: 'eligible', archived: false, dnc: false,
        normalizedName: 'second', normalizedPhone: '', normalizedWebsite: '', normalizedEmail: '' });
      const audience = await AudienceModel.create({ name: 'Original' });
      await AudienceMemberModel.create({ audienceId: audience.id, businessId: first.id });
      AudienceMemberModel.addHook('beforeBulkCreate', 'simulate_failure', () => { throw new Error('test replacement failure'); });
      try {
        const res = await fetch(`${baseUrl}/api/audiences/${audience.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Modified', businessIds: [second.id] }) });
        assert.equal(res.status, 500);
        assert.equal((await AudienceModel.findByPk(audience.id))?.name, 'Original');
        const members = await AudienceMemberModel.findAll({ where: { audienceId: audience.id } });
        assert.deepEqual(members.map((m) => m.businessId), [first.id]);
      } finally { AudienceMemberModel.removeHook('beforeBulkCreate', 'simulate_failure'); }
    });

    await t.test('E04: Roll back campaign creation when association write fails', async () => {
      await cleanDatabase();
      const audience = await AudienceModel.create({ name: 'Audience' });
      CampaignAudienceModel.addHook('beforeBulkCreate', 'simulate_failure', () => { throw new Error('test campaign association failure'); });
      try {
        const res = await fetch(`${baseUrl}/api/campaigns`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Partial campaign', audienceIds: [audience.id] }) });
        assert.equal(res.status, 500);
        assert.equal(await CampaignModel.count(), 0);
        assert.equal(await CampaignAudienceModel.count(), 0);
      } finally { CampaignAudienceModel.removeHook('beforeBulkCreate', 'simulate_failure'); }
    });

    // Enhancement Three: database integrity and immutable historical records.
    await t.test('D01: Business contact normalization stays in sync after edits', async () => {
      await cleanDatabase();
      const b = await BusinessModel.create({ name: 'Contacts', category: 'auto_detailing',
        normalizedName: 'contacts', email: 'Info@Contacts.com', normalizedEmail: 'info@contacts.com',
        phone: '555-555-1234', normalizedPhone: '5555551234', website: null, normalizedWebsite: null });
      const contacts = await BusinessContactModel.findAll({ where: { businessId: b.id } });
      assert.deepEqual(contacts.map((c) => c.kind).sort(), ['email','phone']);
      b.email = 'new@contacts.com'; b.normalizedEmail = 'new@contacts.com';
      b.phone = null; b.normalizedPhone = null;
      await b.save();
      const updated = await BusinessContactModel.findAll({ where: { businessId: b.id } });
      assert.equal(updated.length, 1);
      assert.equal(updated[0].kind, 'email');
      assert.equal(updated[0].normalizedValue, 'new@contacts.com');
    });

    await t.test('D02: CSV import rolls back batch and business after a mid-row failure', async () => {
      await cleanDatabase();
      const beforeBatches = await ImportBatchModel.count();
      const beforeBusinesses = await BusinessModel.count();
      ImportRowModel.addHook('beforeCreate', 'test_row_failure', () => { throw new Error('injected failure'); });
      try {
        const csv = 'name,phone,website,email,category,city,state\nRollback Test,5555559999,,a@rollback.example,auto_detailing,Seattle,WA';
        const body = new FormData(); body.append('file', new Blob([csv], { type: 'text/csv' }), 'rollback.csv');
        const response = await fetch(`${baseUrl}/api/imports`, { method: 'POST', body });
        assert.equal(response.status, 500);
        assert.equal(await ImportBatchModel.count(), beforeBatches);
        assert.equal(await BusinessModel.count(), beforeBusinesses);
      } finally { ImportRowModel.removeHook('beforeCreate', 'test_row_failure'); }
    });

    await t.test('D03: Exact exported CSV remains retrievable after business changes', async () => {
      await cleanDatabase();
      const b = await BusinessModel.create({ name: 'Snapshot Shop', category: 'auto_detailing', qualification: 'eligible',
        normalizedName: 'snapshot shop', email: 'old@snapshot.example', normalizedEmail: 'old@snapshot.example' });
      const audience = await AudienceModel.create({ name: 'Snapshots' });
      await AudienceMemberModel.create({ audienceId: audience.id, businessId: b.id });
      const campaign = await CampaignModel.create({ name: 'History' });
      await CampaignAudienceModel.create({ campaignId: campaign.id, audienceId: audience.id });
      const exportResponse = await fetch(`${baseUrl}/api/campaigns/${campaign.id}/export.csv`);
      assert.equal(exportResponse.status, 200);
      const id = exportResponse.headers.get('x-export-snapshot-id');
      assert.ok(id);
      const original = await exportResponse.text();
      assert.match(original, /old@snapshot.example/);
      assert.equal(await CampaignExportModel.count({ where: { campaignId: campaign.id } }), 1);
      b.email = 'new@snapshot.example'; b.normalizedEmail = 'new@snapshot.example';
      await b.save();
      const historic = await fetch(`${baseUrl}/api/campaigns/${campaign.id}/exports/${id}.csv`);
      assert.equal(historic.status, 200);
      assert.equal(await historic.text(), original);
      const list = await fetch(`${baseUrl}/api/campaigns/${campaign.id}/exports`);
      assert.equal(list.status, 200);
      assert.equal((await list.json()).exports.length, 1);
      const second = await fetch(`${baseUrl}/api/campaigns/${campaign.id}/export.csv`);
      assert.equal(second.status, 200);
      assert.match(await second.text(), /new@snapshot.example/);
      assert.equal(await CampaignExportModel.count({ where: { campaignId: campaign.id } }), 2);
    });

    await t.test('D04: Relational uniqueness and foreign keys reject invalid rows', async () => {
      await cleanDatabase();
      const b = await BusinessModel.create({ name: 'Unique', category: 'other', normalizedName: 'unique' });
      await BusinessContactModel.create({ businessId: b.id, kind: 'email', value: 'one@a.test', normalizedValue: 'one@a.test' });
      await assert.rejects(BusinessContactModel.create({ businessId: b.id, kind: 'email', value: 'two@a.test', normalizedValue: 'two@a.test' }));
      await assert.rejects(BusinessContactModel.create({ businessId: '00000000-0000-4000-8000-000000000001', kind: 'phone', value: '5555555555', normalizedValue: '5555555555' }));
    });

    // ----------------------------------------------------
    // T10: Regressions
    // Healthcheck dynamic route, database connectivity, and environment metadata.
    // ----------------------------------------------------
    await t.test('T10: Regressions — healthcheck route and bootstrap integrity', async () => {
      const res = await fetch(`${baseUrl}/api/healthcheck`);
      assert.equal(res.status, 200);
      const data = await res.json();

      assert.equal(data.success, true);
      assert.equal(data.dynamicRoutesLoaded, true);
      assert.equal(data.dbEnabled, true);
      assert.ok(data.dialect, 'Dialect should be specified');
      assert.ok(data.timestamp, 'Timestamp should be present');
    });

  } finally {
    await close();
  }
});
