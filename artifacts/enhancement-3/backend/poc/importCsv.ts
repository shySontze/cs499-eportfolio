import { parse } from 'csv-parse/sync';
import type { Sequelize, Transaction } from 'sequelize';
import { BusinessModel } from '@/models/business.model';
import { ImportBatchModel } from '@/models/importBatch.model';
import { ImportRowModel } from '@/models/importRow.model';
import {
  CandidateRecord,
  ExistingBusinessIdentity,
  isValidEmail,
  isValidHttpUrl,
  normalizeEmail,
  normalizeName,
  normalizePhone,
  normalizeWebsite,
} from './matchBusiness';
import { IndexedBusinessMatcher } from './indexedBusinessMatcher';

export const REQUIRED_HEADERS = [
  'name',
  'phone',
  'website',
  'email',
  'category',
  'city',
  'state',
];

export const ALLOWED_CATEGORIES = new Set(['auto_detailing', 'other', 'unknown']);

export interface ImportResult {
  batch: ImportBatchModel;
  rows: Array<{
    rowNumber: number;
    status: 'created' | 'duplicate' | 'held' | 'rejected';
    reason: string | null;
    businessId: string | null;
  }>;
}

export class ImportValidationError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ImportValidationError';
  }
}

export async function processCsvImport(
  sequelize: Sequelize,
  filename: string,
  csvContent: string | Buffer,
): Promise<ImportResult> {
  const content = typeof csvContent === 'string' ? csvContent : csvContent.toString('utf-8');

  let rawRecords: string[][];
  try {
    rawRecords = parse(content, {
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
    });
  } catch (err: any) {
    throw new ImportValidationError('malformed_csv', `Failed to parse CSV: ${err.message}`);
  }

  if (rawRecords.length === 0) {
    throw new ImportValidationError('empty_file', 'CSV file contains no data');
  }

  const headerRow = rawRecords[0].map((h) => h.trim().toLowerCase());

  // Verify exact headers: name,phone,website,email,category,city,state
  if (
    headerRow.length !== REQUIRED_HEADERS.length ||
    !REQUIRED_HEADERS.every((expected, idx) => headerRow[idx] === expected)
  ) {
    throw new ImportValidationError(
      'invalid_headers',
      `CSV headers must exactly match: ${REQUIRED_HEADERS.join(',')}`,
    );
  }

  const dataRows = rawRecords.slice(1);
  if (dataRows.length > 5000) {
    throw new ImportValidationError(
      'row_limit_exceeded',
      `CSV exceeds maximum allowed limit of 5,000 data rows (found ${dataRows.length})`,
    );
  }

  return sequelize.transaction(async (transaction) => {
  // Fetch all existing businesses to match against
  const existingBusinesses = await BusinessModel.findAll({
    attributes: ['id', 'name', 'normalizedName', 'normalizedPhone', 'normalizedWebsite', 'normalizedEmail', 'archived'],
    transaction,
  });

  const knownIdentities: ExistingBusinessIdentity[] = existingBusinesses.map((b) => ({
    id: b.id,
    name: b.name,
    normalizedName: b.normalizedName,
    normalizedPhone: b.normalizedPhone,
    normalizedWebsite: b.normalizedWebsite,
    normalizedEmail: b.normalizedEmail,
    archived: b.archived,
  }));

  // Build the in-memory index once; subsequent newly created records are indexed.
  const matcher = new IndexedBusinessMatcher(knownIdentities);

  // Create batch record
  const batch = await ImportBatchModel.create({
    filename,
    rowCount: dataRows.length,
    createdCount: 0,
    duplicateCount: 0,
    heldCount: 0,
    rejectedCount: 0,
  }, { transaction });

  let createdCount = 0;
  let duplicateCount = 0;
  let heldCount = 0;
  let rejectedCount = 0;

  const resultRows: ImportResult['rows'] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const rowNumber = i + 1;
    const rowValues = dataRows[i];

    const originalRow: Record<string, string> = {
      name: rowValues[0] ?? '',
      phone: rowValues[1] ?? '',
      website: rowValues[2] ?? '',
      email: rowValues[3] ?? '',
      category: rowValues[4] ?? '',
      city: rowValues[5] ?? '',
      state: rowValues[6] ?? '',
    };

    const name = originalRow.name.trim();
    const phone = originalRow.phone.trim();
    const website = originalRow.website.trim();
    const email = originalRow.email.trim();
    const category = originalRow.category.trim().toLowerCase();
    const city = originalRow.city.trim();
    const state = originalRow.state.trim();

    // 1. Validation checks
    let rejectionReason: string | null = null;

    if (!name) {
      rejectionReason = 'missing_name';
    } else if (!ALLOWED_CATEGORIES.has(category)) {
      rejectionReason = 'invalid_category';
    } else {
      const hasPhone = phone.replace(/\D/g, '').length >= 7;
      const hasWebsite = isValidHttpUrl(website);

      if (!hasPhone && !hasWebsite) {
        rejectionReason = 'missing_phone_and_website';
      } else if (email && !isValidEmail(email)) {
        rejectionReason = 'invalid_email';
      }
    }

    if (rejectionReason) {
      rejectedCount++;
      await ImportRowModel.create({
        batchId: batch.id,
        rowNumber,
        originalRow,
        status: 'rejected',
        reason: rejectionReason,
        businessId: null,
      }, { transaction });

      resultRows.push({
        rowNumber,
        status: 'rejected',
        reason: rejectionReason,
        businessId: null,
      });
      continue;
    }

    // 2. Normalization
    const normalizedNameVal = normalizeName(name);
    const normalizedPhoneVal = normalizePhone(phone);
    const normalizedWebsiteVal = normalizeWebsite(website);
    const normalizedEmailVal = normalizeEmail(email);

    const candidate: CandidateRecord = {
      name,
      phone: phone || null,
      website: website || null,
      email: email || null,
      category,
      city: city || null,
      state: state || null,
      normalizedName: normalizedNameVal,
      normalizedPhone: normalizedPhoneVal,
      normalizedWebsite: normalizedWebsiteVal,
      normalizedEmail: normalizedEmailVal,
    };

    // 3. Matching
    const matchOutcome = matcher.match(candidate);

    if (matchOutcome.status === 'duplicate') {
      duplicateCount++;
      await ImportRowModel.create({
        batchId: batch.id,
        rowNumber,
        originalRow,
        status: 'duplicate',
        reason: matchOutcome.reason,
        businessId: matchOutcome.matchedBusinessId,
      }, { transaction });

      resultRows.push({
        rowNumber,
        status: 'duplicate',
        reason: matchOutcome.reason,
        businessId: matchOutcome.matchedBusinessId,
      });
    } else if (matchOutcome.status === 'held') {
      heldCount++;
      await ImportRowModel.create({
        batchId: batch.id,
        rowNumber,
        originalRow,
        status: 'held',
        reason: matchOutcome.reason,
        businessId: matchOutcome.matchedBusinessId ?? null,
      }, { transaction });

      resultRows.push({
        rowNumber,
        status: 'held',
        reason: matchOutcome.reason,
        businessId: matchOutcome.matchedBusinessId ?? null,
      });
    } else {
      // Create new business
      const qualification =
        category === 'auto_detailing'
          ? 'eligible'
          : category === 'other'
            ? 'ineligible'
            : 'unresolved';

      const newBusiness = await BusinessModel.create({
        name,
        phone: phone || null,
        website: website || null,
        email: email || null,
        category,
        city: city || null,
        state: state || null,
        normalizedName: normalizedNameVal,
        normalizedPhone: normalizedPhoneVal,
        normalizedWebsite: normalizedWebsiteVal,
        normalizedEmail: normalizedEmailVal,
        qualification,
        archived: false,
        dnc: false,
      }, { transaction });

      // Add to knownIdentities for intra-batch deduplication
      matcher.add({
        id: newBusiness.id,
        name: newBusiness.name,
        normalizedName: newBusiness.normalizedName,
        normalizedPhone: newBusiness.normalizedPhone,
        normalizedWebsite: newBusiness.normalizedWebsite,
        normalizedEmail: newBusiness.normalizedEmail,
        archived: false,
      });

      createdCount++;
      await ImportRowModel.create({
        batchId: batch.id,
        rowNumber,
        originalRow,
        status: 'created',
        reason: null,
        businessId: newBusiness.id,
      }, { transaction });

      resultRows.push({
        rowNumber,
        status: 'created',
        reason: null,
        businessId: newBusiness.id,
      });
    }
  }

  // Update batch counts
  batch.createdCount = createdCount;
  batch.duplicateCount = duplicateCount;
  batch.heldCount = heldCount;
  batch.rejectedCount = rejectedCount;
  await batch.save({ transaction });

  return { batch, rows: resultRows };
  });
}

