import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Sequelize,
} from 'sequelize';

export class BusinessModel extends Model<
  InferAttributes<BusinessModel>,
  InferCreationAttributes<BusinessModel>
> {
  declare id: CreationOptional<string>;
  declare name: string;
  declare phone: string | null;
  declare website: string | null;
  declare email: string | null;
  declare category: string;
  declare city: string | null;
  declare state: string | null;
  declare normalizedName: string;
  declare normalizedPhone: string | null;
  declare normalizedWebsite: string | null;
  declare normalizedEmail: string | null;
  declare qualification: CreationOptional<string>;
  declare archived: CreationOptional<boolean>;
  declare dnc: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof BusinessModel {
    const existingModel = sequelize.models.BusinessModel as typeof BusinessModel | undefined;
    if (existingModel) {
      return existingModel;
    }

    BusinessModel.init(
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
        phone: {
          type: DataTypes.STRING,
          allowNull: true,
        },
        website: {
          type: DataTypes.STRING,
          allowNull: true,
        },
        email: {
          type: DataTypes.STRING,
          allowNull: true,
        },
        category: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        city: {
          type: DataTypes.STRING,
          allowNull: true,
        },
        state: {
          type: DataTypes.STRING,
          allowNull: true,
        },
        normalizedName: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        normalizedPhone: {
          type: DataTypes.STRING,
          allowNull: true,
        },
        normalizedWebsite: {
          type: DataTypes.STRING,
          allowNull: true,
        },
        normalizedEmail: {
          type: DataTypes.STRING,
          allowNull: true,
        },
        qualification: {
          type: DataTypes.STRING,
          allowNull: false,
          defaultValue: 'unresolved',
        },
        archived: {
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        },
        dnc: {
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: false,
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
        tableName: 'businesses',
        modelName: 'BusinessModel',
      },
    );

    return BusinessModel;
  }

  static associate(models: Record<string, any>): void {
    if (models.ImportRowModel) {
      BusinessModel.hasMany(models.ImportRowModel, { foreignKey: 'businessId', as: 'importRows' });
    }
    if (models.AudienceMemberModel) {
      BusinessModel.hasMany(models.AudienceMemberModel, { foreignKey: 'businessId', as: 'audienceMemberships' });
    }
    if (models.AudienceModel && models.AudienceMemberModel) {
      BusinessModel.belongsToMany(models.AudienceModel, {
        through: models.AudienceMemberModel,
        foreignKey: 'businessId',
        otherKey: 'audienceId',
        as: 'audiences',
      });
    }
  }
}

