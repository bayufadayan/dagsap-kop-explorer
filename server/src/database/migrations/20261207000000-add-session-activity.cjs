async function up(queryInterface, DataTypes) {
  await queryInterface.addColumn('access_sessions', 'last_activity_at', { type: DataTypes.DATE(3), allowNull: true });
  await queryInterface.sequelize.query('UPDATE access_sessions SET last_activity_at = UTC_TIMESTAMP(3) WHERE access_type = \'user\' AND revoked_at IS NULL');
}
async function down(queryInterface) {
  await queryInterface.removeColumn('access_sessions', 'last_activity_at');
}
module.exports = { up, down };
