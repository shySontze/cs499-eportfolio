import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Sequelize,
} from 'sequelize';

export class ImportBatchModel extends Model<
  InferAttributes<ImportBatchModel>,
  InferCreationAttributes<ImportBatchModel>
> {
  declare id: CreationOptional<string>;
  declare filename: string;
  declare rowCount: CreationOptional<number>;
  declare createdCount: CreationOptional<number>;
  declare duplicateCount: CreationOptional<number>;
  declare heldCount: CreationOptional<number>;
  declare rejectedCount: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof ImportBatchModel {
    const existingModel = sequelize.models.ImportBatchModel as typeof ImportBatchModel | undefined;
    if (existingModel) {
      return existingModel;
    }

    ImportBatchModel.init(
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        filename: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        rowCount: {
          type: DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        createdCount: {
          type: DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        duplicateCount: {
          type: DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        heldCount: {
          type: DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        rejectedCount: {
          type: DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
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
        tableName: 'import_batches',
        modelName: 'ImportBatchModel',
      },
    );

    return ImportBatchModel;
  }

  static associate(models: Record<string, any>): void {
    if (models.ImportRowModel) {
      ImportBatchModel.hasMany(models.ImportRowModel, { foreignKey: 'batchId', as: 'rows' });
    }
  }
}

