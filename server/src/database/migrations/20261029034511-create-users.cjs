// Migration 04/17 — users. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('users', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    username: { type: DataTypes.STRING(80), allowNull: false },
    display_name: { type: DataTypes.STRING(150), allowNull: false },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    last_login_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('users', ['username'], {
    name: 'uq_users_username',
    unique: true,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('users');
}

module.exports = { up, down };
