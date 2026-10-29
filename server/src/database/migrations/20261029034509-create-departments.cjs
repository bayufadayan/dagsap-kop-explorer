// Migration 02/17 — departments. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('departments', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    normalized_name: { type: DataTypes.STRING(150), allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('departments', ['normalized_name'], {
    name: 'uq_departments_normalized_name',
    unique: true,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('departments');
}

module.exports = { up, down };
