import type { Transaction } from 'sequelize';
import { AudienceMemberModel } from '@/models/audienceMember.model';
import { BusinessModel } from '@/models/business.model';
import { CampaignAudienceModel } from '@/models/campaignAudience.model';
import { CampaignModel } from '@/models/campaign.model';
import { EmailSuppressionModel } from '@/models/emailSuppression.model';
import { isValidEmail, normalizeEmail } from './matchBusiness';

export interface RecipientItem {
  businessId: string;
  businessName: string;
  email: string;
}

export interface ExcludedCounts {
  archived: number;
  unqualified: number;
  dnc: number;
  missing_email: number;
  invalid_email: number;
  suppressed: number;
  duplicate_email: number;
}

export interface CampaignEligibilityPreview {
  campaignId: string;
  campaignName: string;
  totalAudienceMembers: number;
  eligibleCount: number;
  excludedCounts: ExcludedCounts;
  recipients: RecipientItem[];
}

export async function evaluateCampaignEligibility(
  campaignId: string,
  transaction?: Transaction,
): Promise<CampaignEligibilityPreview> {
  const campaign = await CampaignModel.findByPk(campaignId, { transaction });
  if (!campaign) {
    throw new Error('Campaign not found');
  }

  // Get all associated audience IDs
  const campaignAudiences = await CampaignAudienceModel.findAll({
    where: { campaignId },
    transaction,
  });
  const audienceIds = campaignAudiences.map((ca) => ca.audienceId);

  if (audienceIds.length === 0) {
    return {
      campaignId: campaign.id,
      campaignName: campaign.name,
      totalAudienceMembers: 0,
      eligibleCount: 0,
      excludedCounts: {
        archived: 0,
        unqualified: 0,
        dnc: 0,
        missing_email: 0,
        invalid_email: 0,
        suppressed: 0,
        duplicate_email: 0,
      },
      recipients: [],
    };
  }

  // Union audience members
  const audienceMembers = await AudienceMemberModel.findAll({
    where: { audienceId: audienceIds },
    transaction,
  });

  const uniqueBusinessIds = Array.from(
    new Set(audienceMembers.map((am) => am.businessId)),
  );

  if (uniqueBusinessIds.length === 0) {
    return {
      campaignId: campaign.id,
      campaignName: campaign.name,
      totalAudienceMembers: 0,
      eligibleCount: 0,
      excludedCounts: {
        archived: 0,
        unqualified: 0,
        dnc: 0,
        missing_email: 0,
        invalid_email: 0,
        suppressed: 0,
        duplicate_email: 0,
      },
      recipients: [],
    };
  }

  // Fetch current business records
  const businesses = await BusinessModel.findAll({
    where: { id: uniqueBusinessIds },
    transaction,
    order: [
      ['name', 'ASC'],
      ['id', 'ASC'],
    ],
  });

  // Fetch global suppressions
  const suppressions = await EmailSuppressionModel.findAll({ transaction });
  const suppressedEmails = new Set(
    suppressions.map((s) => s.email.trim().toLowerCase()),
  );

  const excludedCounts: ExcludedCounts = {
    archived: 0,
    unqualified: 0,
    dnc: 0,
    missing_email: 0,
    invalid_email: 0,
    suppressed: 0,
    duplicate_email: 0,
  };

  const recipients: RecipientItem[] = [];
  const seenEmails = new Set<string>();

  for (const b of businesses) {
    if (b.archived) {
      excludedCounts.archived++;
      continue;
    }

    if (b.qualification !== 'eligible') {
      excludedCounts.unqualified++;
      continue;
    }

    if (b.dnc) {
      excludedCounts.dnc++;
      continue;
    }

    if (!b.email || b.email.trim() === '') {
      excludedCounts.missing_email++;
      continue;
    }

    if (!isValidEmail(b.email)) {
      excludedCounts.invalid_email++;
      continue;
    }

    const normEmail = b.normalizedEmail || normalizeEmail(b.email) || '';
    if (suppressedEmails.has(normEmail)) {
      excludedCounts.suppressed++;
      continue;
    }

    if (seenEmails.has(normEmail)) {
      excludedCounts.duplicate_email++;
      continue;
    }

    seenEmails.add(normEmail);
    recipients.push({
      businessId: b.id,
      businessName: b.name,
      email: b.email,
    });
  }

  return {
    campaignId: campaign.id,
    campaignName: campaign.name,
    totalAudienceMembers: uniqueBusinessIds.length,
    eligibleCount: recipients.length,
    excludedCounts,
    recipients,
  };
}

/**
 * Escapes a cell value for safe RFC 4180 CSV output while protecting against spreadsheet formula injection (CWE-1236).
 */
export function sanitizeCsvField(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '""';
  }

  let str = String(value);

  // Defend against formula injection: if starts with '=', '+', '-', '@', '\t', '\r'
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // RFC 4180 escaping
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export function generateRecipientsCsv(recipients: RecipientItem[]): string {
  const header = 'business_id,business_name,email';
  const rows = recipients.map((r) =>
    [
      sanitizeCsvField(r.businessId),
      sanitizeCsvField(r.businessName),
      sanitizeCsvField(r.email),
    ].join(','),
  );

  return [header, ...rows].join('\r\n') + '\r\n';
}

