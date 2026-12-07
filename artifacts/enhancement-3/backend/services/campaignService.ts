import { AudienceModel } from '@/models/audience.model';
import { CampaignModel } from '@/models/campaign.model';
import { CampaignAudienceModel } from '@/models/campaignAudience.model';
import { requireIds, requireName, WorkflowInputError } from './workflowValidation';

/** Creates a campaign atomically with all selected audience references. */
export async function createCampaign(input: { name?: unknown; audienceIds?: unknown }) {
  const name = requireName(input.name, 'Campaign');
  if (input.audienceIds === undefined) throw new WorkflowInputError('missing_audiences', 'At least one audience must be selected');
  const ids = requireIds(input.audienceIds, 'audienceIds', false);
  const db = CampaignModel.sequelize;
  if (!db) throw new Error('Campaign database is not initialized');
  return db.transaction(async (transaction) => {
    const known = new Set((await AudienceModel.findAll({ where: { id: ids }, attributes: ['id'], transaction })).map((a) => a.id));
    const missing = ids.filter((id) => !known.has(id));
    if (missing.length) throw new WorkflowInputError('invalid_audience_ids', `Unknown audience IDs: ${missing.join(', ')}`);
    const campaign = await CampaignModel.create({ name }, { transaction });
    await CampaignAudienceModel.bulkCreate(ids.map((audienceId) => ({ campaignId: campaign.id, audienceId })), { transaction });
    return { id: campaign.id, name: campaign.name, audienceIds: ids, createdAt: campaign.createdAt, updatedAt: campaign.updatedAt };
  });
}
