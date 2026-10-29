// Migration 08/17 — saved_views. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('saved_views', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    owner_user_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    name: { type: DataTypes.STRING(160), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    view_config: { type: DataTypes.JSON, allowNull: false },
    version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
    deleted_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('saved_views', ['owner_user_id', 'deleted_at'], {
    name: 'idx_saved_views_owner_deleted',
    unique: false,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('saved_views');
}

module.exports = { up, down };
