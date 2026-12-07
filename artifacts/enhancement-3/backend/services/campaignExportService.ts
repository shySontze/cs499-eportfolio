import { createHash } from 'node:crypto';
import { CampaignModel } from '@/models/campaign.model';
import { CampaignExportModel } from '@/models/campaignExport.model';
import { evaluateCampaignEligibility, generateRecipientsCsv } from '@/poc/exportRecipients';

export class EmptyCampaignExportError extends Error {}

/** A single transaction reads eligibility and persists the exact bytes returned to the client. */
export async function createCampaignExport(campaignId: string) {
  const db = CampaignModel.sequelize;
  if (!db) throw new Error('Database not initialized');
  return db.transaction(async (transaction) => {
    const campaign = await CampaignModel.findByPk(campaignId, { transaction });
    if (!campaign) return null;
    const preview = await evaluateCampaignEligibility(campaignId, transaction);
    if (!preview.eligibleCount) throw new EmptyCampaignExportError('Campaign has no eligible recipients to export');
    const csvContent = generateRecipientsCsv(preview.recipients);
    const csvSha256 = createHash('sha256').update(csvContent, 'utf8').digest('hex');
    const snapshot = await CampaignExportModel.create({
      campaignId, recipientCount: preview.eligibleCount, csvSha256, csvContent,
    }, { transaction });
    return { snapshot, campaignName: campaign.name, csvContent };
  });
}

export async function listCampaignExports(campaignId: string) {
  return CampaignExportModel.findAll({ where: { campaignId },
    attributes: ['id','campaignId','recipientCount','csvSha256','createdAt'],
    order: [['createdAt','DESC'],['id','DESC']] });
}
