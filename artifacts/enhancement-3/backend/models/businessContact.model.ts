import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model, Sequelize } from 'sequelize';

/** One normalized contact per business and channel. Business columns remain a compatibility view. */
export class BusinessContactModel extends Model<InferAttributes<BusinessContactModel>, InferCreationAttributes<BusinessContactModel>> {
  declare id: CreationOptional<string>;
  declare businessId: string;
  declare kind: string;
  declare value: string;
  declare normalizedValue: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof BusinessContactModel {
    const existing = sequelize.models.BusinessContactModel as typeof BusinessContactModel | undefined;
    if (existing) return existing;
    BusinessContactModel.init({
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      businessId: { type: DataTypes.UUID, allowNull: false, references: { model: 'businesses', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      kind: { type: DataTypes.STRING(16), allowNull: false, validate: { isIn: [['email','phone','website']] } },
      value: { type: DataTypes.STRING, allowNull: false },
      normalizedValue: { type: DataTypes.STRING, allowNull: false },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    }, { sequelize, tableName: 'business_contacts', modelName: 'BusinessContactModel',
      indexes: [
        { name: 'business_contacts_business_kind_uq', unique: true, fields: ['businessId','kind'] },
        { name: 'business_contacts_normalized_lookup_idx', fields: ['kind','normalizedValue'] },
      ] });
    return BusinessContactModel;
  }
  static associate(models: Record<string, any>): void {
    if (models.BusinessModel) BusinessContactModel.belongsTo(models.BusinessModel, { foreignKey: 'businessId', as: 'business' });
  }
}
