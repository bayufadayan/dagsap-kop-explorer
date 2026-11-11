async function up(queryInterface, DataTypes) {
  await queryInterface.addColumn('users', 'origin_scope', {
    type: DataTypes.JSON,
    allowNull: true,
  });
}

async function down(queryInterface) {
  const [rows] = await queryInterface.sequelize.query(
    'SELECT id FROM users WHERE origin_scope IS NOT NULL LIMIT 1'
  );
  if (rows.length)
    throw new Error(
      'Rollback tidak dapat dilakukan selama cakupan Asal KOP terbatas masih digunakan.'
    );
  await queryInterface.removeColumn('users', 'origin_scope');
}

module.exports = { up, down };
