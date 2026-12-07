import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Sequelize,
} from 'sequelize';

export class ImportRowModel extends Model<
  InferAttributes<ImportRowModel>,
  InferCreationAttributes<ImportRowModel>
> {
  declare id: CreationOptional<string>;
  declare batchId: string;
  declare rowNumber: number;
  declare originalRow: Record<string, any>;
  declare status: string;
  declare reason: string | null;
  declare businessId: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof ImportRowModel {
    const existingModel = sequelize.models.ImportRowModel as typeof ImportRowModel | undefined;
    if (existingModel) {
      return existingModel;
    }

    ImportRowModel.init(
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        batchId: {
          type: DataTypes.UUID,
          allowNull: false,
        },
        rowNumber: {
          type: DataTypes.INTEGER,
          allowNull: false,
        },
        originalRow: {
          type: DataTypes.JSON,
          allowNull: false,
        },
        status: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        reason: {
          type: DataTypes.STRING,
          allowNull: true,
        },
        businessId: {
          type: DataTypes.UUID,
          allowNull: true,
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
        tableName: 'import_rows',
        modelName: 'ImportRowModel',
        indexes: [{ name: 'import_rows_batch_row_uq', unique: true, fields: ['batchId','rowNumber'] }],
      },
    );

    return ImportRowModel;
  }

  static associate(models: Record<string, any>): void {
    if (models.ImportBatchModel) {
      ImportRowModel.belongsTo(models.ImportBatchModel, { foreignKey: 'batchId', as: 'batch' });
    }
    if (models.BusinessModel) {
      ImportRowModel.belongsTo(models.BusinessModel, { foreignKey: 'businessId', as: 'business' });
    }
  }
}

