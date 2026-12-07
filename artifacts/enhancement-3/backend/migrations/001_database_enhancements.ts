import { DataTypes, QueryInterface, Transaction } from 'sequelize';

/** Re-runnable DDL for populated SQLite or PostgreSQL instances. Apply through migrate.ts. */
export async function up(qi: QueryInterface, transaction: Transaction) {
  const opts = { transaction };
  const tables = (await qi.showAllTables({ transaction })).map(String);
  if (!tables.includes('business_contacts')) {
    await qi.createTable('business_contacts', {
      id: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
      businessId: { type: DataTypes.UUID, allowNull: false, references: { model: 'businesses', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      kind: { type: DataTypes.STRING(16), allowNull: false },
      value: { type: DataTypes.STRING, allowNull: false },
      normalizedValue: { type: DataTypes.STRING, allowNull: false },
      createdAt: { type: DataTypes.DATE, allowNull: false },
      updatedAt: { type: DataTypes.DATE, allowNull: false },
    }, opts);
  }
  if (!tables.includes('campaign_exports')) {
    await qi.createTable('campaign_exports', {
      id: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
      campaignId: { type: DataTypes.UUID, allowNull: false, references: { model: 'campaigns', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE' },
      recipientCount: { type: DataTypes.INTEGER, allowNull: false },
      csvSha256: { type: DataTypes.STRING(64), allowNull: false },
      csvContent: { type: DataTypes.TEXT, allowNull: false },
      createdAt: { type: DataTypes.DATE, allowNull: false },
    }, opts);
  }
  async function ensureIndex(table: string, name: string, fields: string[], unique = false) {
    const found = await qi.showIndex(table, { transaction });
    if (!found.some((entry) => entry.name === name)) await qi.addIndex(table, fields, { name, unique, transaction });
  }
  await ensureIndex('business_contacts', 'business_contacts_business_kind_uq', ['businessId','kind'], true);
  await ensureIndex('business_contacts', 'business_contacts_normalized_lookup_idx', ['kind','normalizedValue']);
  await ensureIndex('campaign_exports', 'campaign_exports_campaign_created_idx', ['campaignId','createdAt']);
  await ensureIndex('businesses', 'businesses_normalized_email_idx', ['normalizedEmail']);
  await ensureIndex('businesses', 'businesses_normalized_phone_idx', ['normalizedPhone']);
  await ensureIndex('import_rows', 'import_rows_batch_row_uq', ['batchId','rowNumber'], true);

  // One-time backfill, preserving original values. No credentials or CSV content logged.
  const [rows] = await qi.sequelize.query(
    'SELECT id, email, "normalizedEmail", phone, "normalizedPhone", website, "normalizedWebsite" FROM businesses',
    { transaction },
  );
  const now = new Date();
  const existing = await qi.sequelize.query('SELECT "businessId", kind FROM business_contacts', { transaction });
  const keys = new Set((existing[0] as any[]).map((r) => `${r.businessId}:${r.kind}`));
  const records: Array<Record<string, unknown>> = [];
  const { randomUUID } = await import('node:crypto');
  for (const row of rows as any[]) {
    for (const [kind, value, normalized] of [
      ['email',row.email,row.normalizedEmail],['phone',row.phone,row.normalizedPhone],['website',row.website,row.normalizedWebsite],
    ]) {
      if (value && normalized && !keys.has(`${row.id}:${kind}`)) records.push({ id: randomUUID(), businessId: row.id, kind, value, normalizedValue: normalized, createdAt: now, updatedAt: now });
    }
  }
  if (records.length) await qi.bulkInsert('business_contacts', records, { transaction });
}
