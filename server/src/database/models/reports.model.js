// reports — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineReports(sequelize, DataTypes) {
  return sequelize.define(
    'reports',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      year: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false },
      month: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'reports', timestamps: false, underscored: true }
  );
}
