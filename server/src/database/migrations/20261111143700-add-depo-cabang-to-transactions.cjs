async function up(queryInterface, DataTypes) {
  await queryInterface.addColumn('transactions', 'depo_cabang', {
    type: DataTypes.STRING(150),
    allowNull: true,
  });
}

async function down(queryInterface) {
  await queryInterface.removeColumn('transactions', 'depo_cabang');
}

module.exports = { up, down };
