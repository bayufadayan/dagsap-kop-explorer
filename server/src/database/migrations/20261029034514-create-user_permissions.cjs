// Migration 07/17 — user_permissions. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('user_permissions', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    user_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    permission_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'permissions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('user_permissions', ['user_id', 'permission_id'], {
    name: 'uq_user_permissions_user_permission',
    unique: true,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('user_permissions');
}

module.exports = { up, down };
