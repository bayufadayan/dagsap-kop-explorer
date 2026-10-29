// Migration 01/17 — reports. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('reports', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    year: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false },
    month: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.sequelize.query(
    'ALTER TABLE `reports` ADD CONSTRAINT `chk_reports_month` CHECK (`month` BETWEEN 1 AND 12)'
  );
  await queryInterface.addIndex('reports', ['year', 'month'], {
    name: 'uq_reports_year_month',
    unique: true,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('reports');
}

module.exports = { up, down };
