// accounts — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineAccounts(sequelize, DataTypes) {
  return sequelize.define(
    'accounts',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      code: { type: DataTypes.STRING(40), allowNull: false },
      name: { type: DataTypes.STRING(180), allowNull: false },
      type: { type: DataTypes.STRING(100), allowNull: true },
      dr_cr: { type: DataTypes.STRING(20), allowNull: true },
      notes: { type: DataTypes.TEXT, allowNull: true },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'accounts', timestamps: false, underscored: true }
  );
}
