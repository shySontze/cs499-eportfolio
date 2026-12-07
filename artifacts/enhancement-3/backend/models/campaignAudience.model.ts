import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Sequelize,
} from 'sequelize';

export class CampaignAudienceModel extends Model<
  InferAttributes<CampaignAudienceModel>,
  InferCreationAttributes<CampaignAudienceModel>
> {
  declare id: CreationOptional<string>;
  declare campaignId: string;
  declare audienceId: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof CampaignAudienceModel {
    const existingModel = sequelize.models.CampaignAudienceModel as typeof CampaignAudienceModel | undefined;
    if (existingModel) {
      return existingModel;
    }

    CampaignAudienceModel.init(
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        campaignId: {
          type: DataTypes.UUID,
          allowNull: false,
        },
        audienceId: {
          type: DataTypes.UUID,
          allowNull: false,
        },
        createdAt: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: DataTypes.NOW,
        },
        updatedAt: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: DataTypes.NOW,
        },
      },
      {
        sequelize,
        tableName: 'campaign_audiences',
        modelName: 'CampaignAudienceModel',
        indexes: [
          {
            unique: true,
            fields: ['campaignId', 'audienceId'],
          },
        ],
      },
    );

    return CampaignAudienceModel;
  }

  static associate(models: Record<string, any>): void {
    if (models.CampaignModel) {
      CampaignAudienceModel.belongsTo(models.CampaignModel, { foreignKey: 'campaignId', as: 'campaign' });
    }
    if (models.AudienceModel) {
      CampaignAudienceModel.belongsTo(models.AudienceModel, { foreignKey: 'audienceId', as: 'audience' });
    }
  }
}

