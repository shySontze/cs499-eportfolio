import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Sequelize,
} from 'sequelize';

export class CampaignModel extends Model<
  InferAttributes<CampaignModel>,
  InferCreationAttributes<CampaignModel>
> {
  declare id: CreationOptional<string>;
  declare name: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof CampaignModel {
    const existingModel = sequelize.models.CampaignModel as typeof CampaignModel | undefined;
    if (existingModel) {
      return existingModel;
    }

    CampaignModel.init(
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        name: {
          type: DataTypes.STRING,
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
        tableName: 'campaigns',
        modelName: 'CampaignModel',
      },
    );

    return CampaignModel;
  }

  static associate(models: Record<string, any>): void {
    if (models.CampaignAudienceModel) {
      CampaignModel.hasMany(models.CampaignAudienceModel, { foreignKey: 'campaignId', as: 'campaignAudiences' });
    }
    if (models.AudienceModel && models.CampaignAudienceModel) {
      CampaignModel.belongsToMany(models.AudienceModel, {
        through: models.CampaignAudienceModel,
        foreignKey: 'campaignId',
        otherKey: 'audienceId',
        as: 'audiences',
      });
    }
  }
}

