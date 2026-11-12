// users — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineUsers(sequelize, DataTypes) {
  return sequelize.define(
    'users',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      username: { type: DataTypes.STRING(80), allowNull: false },
      display_name: { type: DataTypes.STRING(150), allowNull: false },
      origin_scope: { type: DataTypes.JSON, allowNull: true },
      password_hash: { type: DataTypes.STRING(255), allowNull: false },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      last_login_at: { type: DataTypes.DATE(3), allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'users', timestamps: false, underscored: true }
  );
}
