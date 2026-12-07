import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model, Sequelize } from 'sequelize';

/** Append-only history: the CSV is stored as exported, not reconstructed from mutable businesses. */
export class CampaignExportModel extends Model<InferAttributes<CampaignExportModel>, InferCreationAttributes<CampaignExportModel>> {
  declare id: CreationOptional<string>;
  declare campaignId: string;
  declare recipientCount: number;
  declare csvSha256: string;
  declare csvContent: string;
  declare createdAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof CampaignExportModel {
    const existing = sequelize.models.CampaignExportModel as typeof CampaignExportModel | undefined;
    if (existing) return existing;
    CampaignExportModel.init({
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      campaignId: { type: DataTypes.UUID, allowNull: false, references: { model: 'campaigns', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE' },
      recipientCount: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
      csvSha256: { type: DataTypes.STRING(64), allowNull: false },
      csvContent: { type: DataTypes.TEXT, allowNull: false },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    }, { sequelize, tableName: 'campaign_exports', modelName: 'CampaignExportModel', timestamps: false,
      indexes: [{ name: 'campaign_exports_campaign_created_idx', fields: ['campaignId', 'createdAt'] }] });
    return CampaignExportModel;
  }
  static associate(models: Record<string, any>): void {
    if (models.CampaignModel) CampaignExportModel.belongsTo(models.CampaignModel, { foreignKey: 'campaignId', as: 'campaign' });
  }
}
