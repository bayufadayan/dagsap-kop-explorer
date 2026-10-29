// Migration 10/17 — share_link_permissions. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('share_link_permissions', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    share_link_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'share_links', key: 'id' },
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
  await queryInterface.addIndex(
    'share_link_permissions',
    ['share_link_id', 'permission_id'],
    { name: 'uq_share_link_permissions_pair', unique: true }
  );
}

async function down(queryInterface) {
  await queryInterface.dropTable('share_link_permissions');
}

module.exports = { up, down };
