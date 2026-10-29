// Migration 05/17 — permissions. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('permissions', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    code: { type: DataTypes.STRING(100), allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    description: { type: DataTypes.STRING(255), allowNull: true },
    can_assign_to_share: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('permissions', ['code'], {
    name: 'uq_permissions_code',
    unique: true,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('permissions');
}

module.exports = { up, down };
