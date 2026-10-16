// saved_views — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineSavedViews(sequelize, DataTypes) {
  return sequelize.define(
    'saved_views',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      owner_user_id: { type: DataTypes.CHAR(36), allowNull: false },
      name: { type: DataTypes.STRING(160), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      view_config: { type: DataTypes.JSON, allowNull: false },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
      deleted_at: { type: DataTypes.DATE(3), allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'saved_views', timestamps: false, underscored: true }
  );
}
