import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Sequelize,
} from 'sequelize';

export class AudienceMemberModel extends Model<
  InferAttributes<AudienceMemberModel>,
  InferCreationAttributes<AudienceMemberModel>
> {
  declare id: CreationOptional<string>;
  declare audienceId: string;
  declare businessId: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof AudienceMemberModel {
    const existingModel = sequelize.models.AudienceMemberModel as typeof AudienceMemberModel | undefined;
    if (existingModel) {
      return existingModel;
    }

    AudienceMemberModel.init(
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        audienceId: {
          type: DataTypes.UUID,
          allowNull: false,
        },
        businessId: {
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
        tableName: 'audience_members',
        modelName: 'AudienceMemberModel',
        indexes: [
          {
            unique: true,
            fields: ['audienceId', 'businessId'],
          },
        ],
      },
    );

    return AudienceMemberModel;
  }

  static associate(models: Record<string, any>): void {
    if (models.AudienceModel) {
      AudienceMemberModel.belongsTo(models.AudienceModel, { foreignKey: 'audienceId', as: 'audience' });
    }
    if (models.BusinessModel) {
      AudienceMemberModel.belongsTo(models.BusinessModel, { foreignKey: 'businessId', as: 'business' });
    }
  }
}

