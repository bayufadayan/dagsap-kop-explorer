async function up(queryInterface, DataTypes) {
  await queryInterface.addColumn('accounts', 'type', { type: DataTypes.STRING(100), allowNull: true });
  await queryInterface.addColumn('accounts', 'dr_cr', { type: DataTypes.STRING(20), allowNull: true });
  await queryInterface.addColumn('accounts', 'notes', { type: DataTypes.TEXT, allowNull: true });
}

async function down(queryInterface) {
  await queryInterface.removeColumn('accounts', 'notes');
  await queryInterface.removeColumn('accounts', 'dr_cr');
  await queryInterface.removeColumn('accounts', 'type');
}

module.exports = { up, down };
