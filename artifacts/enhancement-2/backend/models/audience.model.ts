import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Sequelize,
} from 'sequelize';

export class AudienceModel extends Model<
  InferAttributes<AudienceModel>,
  InferCreationAttributes<AudienceModel>
> {
  declare id: CreationOptional<string>;
  declare name: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof AudienceModel {
    const existingModel = sequelize.models.AudienceModel as typeof AudienceModel | undefined;
    if (existingModel) {
      return existingModel;
    }

    AudienceModel.init(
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
        tableName: 'audiences',
        modelName: 'AudienceModel',
      },
    );

    return AudienceModel;
  }

  static associate(models: Record<string, any>): void {
    if (models.AudienceMemberModel) {
      AudienceModel.hasMany(models.AudienceMemberModel, { foreignKey: 'audienceId', as: 'members' });
    }
    if (models.BusinessModel && models.AudienceMemberModel) {
      AudienceModel.belongsToMany(models.BusinessModel, {
        through: models.AudienceMemberModel,
        foreignKey: 'audienceId',
        otherKey: 'businessId',
        as: 'businesses',
      });
    }
    if (models.CampaignAudienceModel) {
      AudienceModel.hasMany(models.CampaignAudienceModel, { foreignKey: 'audienceId', as: 'campaignAudiences' });
    }
    if (models.CampaignModel && models.CampaignAudienceModel) {
      AudienceModel.belongsToMany(models.CampaignModel, {
        through: models.CampaignAudienceModel,
        foreignKey: 'audienceId',
        otherKey: 'campaignId',
        as: 'campaigns',
      });
    }
  }
}

