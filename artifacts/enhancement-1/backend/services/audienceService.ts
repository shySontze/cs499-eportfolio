import { AudienceModel } from '@/models/audience.model';
import { AudienceMemberModel } from '@/models/audienceMember.model';
import { BusinessModel } from '@/models/business.model';
import { requireIds, requireName, WorkflowInputError } from './workflowValidation';

async function verifyBusinesses(ids: string[], transaction: any): Promise<void> {
  if (!ids.length) return;
  const existing = await BusinessModel.findAll({ where: { id: ids }, attributes: ['id'], transaction });
  const known = new Set(existing.map((b) => b.id));
  const missing = ids.filter((id) => !known.has(id));
  if (missing.length) throw new WorkflowInputError('invalid_business_ids', `Unknown business IDs: ${missing.join(', ')}`);
}

function formatAudience(audience: AudienceModel, ids: string[]) {
  return { id: audience.id, name: audience.name, memberCount: ids.length, businessIds: ids,
    createdAt: audience.createdAt, updatedAt: audience.updatedAt };
}

/** The audience and all membership writes commit or roll back together. */
export async function createAudience(input: { name?: unknown; businessIds?: unknown }) {
  const name = requireName(input.name, 'Audience');
  const ids = requireIds(input.businessIds ?? [], 'businessIds', true);
  const db = AudienceModel.sequelize;
  if (!db) throw new Error('Audience database is not initialized');
  return db.transaction(async (transaction) => {
    await verifyBusinesses(ids, transaction);
    const audience = await AudienceModel.create({ name }, { transaction });
    if (ids.length) await AudienceMemberModel.bulkCreate(ids.map((businessId) => ({ audienceId: audience.id, businessId })), { transaction });
    return formatAudience(audience, ids);
  });
}

export async function updateAudience(id: string, input: { name?: unknown; businessIds?: unknown }) {
  const name = input.name === undefined ? undefined : requireName(input.name, 'Audience');
  const ids = input.businessIds === undefined ? undefined : requireIds(input.businessIds, 'businessIds', true);
  const db = AudienceModel.sequelize;
  if (!db) throw new Error('Audience database is not initialized');
  return db.transaction(async (transaction) => {
    const audience = await AudienceModel.findByPk(id, { transaction });
    if (!audience) throw new WorkflowInputError('not_found', 'Audience not found');
    if (ids) {
      await verifyBusinesses(ids, transaction);
      await AudienceMemberModel.destroy({ where: { audienceId: audience.id }, transaction });
      if (ids.length) await AudienceMemberModel.bulkCreate(ids.map((businessId) => ({ audienceId: audience.id, businessId })), { transaction });
    }
    if (name !== undefined) { audience.name = name; await audience.save({ transaction }); }
    const finalIds = ids ?? (await AudienceMemberModel.findAll({ where: { audienceId: audience.id }, attributes: ['businessId'], transaction })).map((m) => m.businessId);
    return formatAudience(audience, finalIds);
  });
}
