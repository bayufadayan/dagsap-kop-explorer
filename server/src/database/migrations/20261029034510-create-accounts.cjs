// Migration 03/17 — accounts. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('accounts', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    code: { type: DataTypes.STRING(40), allowNull: false },
    name: { type: DataTypes.STRING(180), allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('accounts', ['code'], {
    name: 'uq_accounts_code',
    unique: true,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('accounts');
}

module.exports = { up, down };
