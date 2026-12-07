import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Sequelize,
} from 'sequelize';

export class EmailSuppressionModel extends Model<
  InferAttributes<EmailSuppressionModel>,
  InferCreationAttributes<EmailSuppressionModel>
> {
  declare id: CreationOptional<string>;
  declare email: string;
  declare reason: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof EmailSuppressionModel {
    const existingModel = sequelize.models.EmailSuppressionModel as typeof EmailSuppressionModel | undefined;
    if (existingModel) {
      return existingModel;
    }

    EmailSuppressionModel.init(
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        email: {
          type: DataTypes.STRING,
          allowNull: false,
          unique: true,
        },
        reason: {
          type: DataTypes.STRING,
          allowNull: true,
          defaultValue: 'manual_suppression',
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
        tableName: 'email_suppressions',
        modelName: 'EmailSuppressionModel',
      },
    );

    return EmailSuppressionModel;
  }
}

