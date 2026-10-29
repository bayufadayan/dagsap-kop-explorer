// Migration 06/17 — pic_mappings. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('pic_mappings', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    normalized_name: { type: DataTypes.STRING(150), allowNull: false },
    department_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'departments', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('pic_mappings', ['normalized_name', 'department_id'], {
    name: 'uq_pic_mappings_name_department',
    unique: true,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('pic_mappings');
}

module.exports = { up, down };
