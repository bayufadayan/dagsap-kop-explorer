const { randomUUID } = require('node:crypto');

async function up(queryInterface, DataTypes) {
  await queryInterface.createTable(
    'kop_origin_masters',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      normalized_name: { type: DataTypes.STRING(150), allowNull: false },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { charset: 'utf8mb4', collate: 'utf8mb4_bin' }
  );
  await queryInterface.addIndex('kop_origin_masters', ['normalized_name'], {
    name: 'uq_kop_origin_master_name',
    unique: true,
  });
  await queryInterface.sequelize.query(
    "ALTER TABLE `master_revisions` MODIFY `entity_type` ENUM('account','department','pic_mapping','depo_cabang','kop_origin') NOT NULL"
  );
  const [origins] = await queryInterface.sequelize.query(
    'SELECT DISTINCT BINARY asal_kop AS asal_kop FROM transactions WHERE asal_kop IS NOT NULL UNION ALL SELECT DISTINCT BINARY asal_kop AS asal_kop FROM import_batches WHERE asal_kop IS NOT NULL'
  );
  const [users] = await queryInterface.sequelize.query(
    'SELECT origin_scope FROM users WHERE origin_scope IS NOT NULL'
  );
  const names = new Map();
  function add(value) {
    if (Buffer.isBuffer(value)) value = value.toString('utf8');
    if (typeof value !== 'string' || !value.trim()) return;
    const name = value.trim();
    const key = name.toLocaleLowerCase('id-ID');
    if (!names.has(key)) names.set(key, name);
  }
  for (const row of origins) add(row.asal_kop);
  for (const row of users) {
    const scope =
      typeof row.origin_scope === 'string'
        ? JSON.parse(row.origin_scope)
        : row.origin_scope;
    if (Array.isArray(scope)) scope.forEach(add);
  }
  const now = new Date();
  const rows = [...names].map(([normalized_name, name]) => ({
    id: randomUUID(),
    name,
    normalized_name,
    is_active: true,
    version: 1,
    created_at: now,
    updated_at: now,
  }));
  if (rows.length) await queryInterface.bulkInsert('kop_origin_masters', rows);
}

async function down(queryInterface) {
  const [revisions] = await queryInterface.sequelize.query(
    "SELECT id FROM master_revisions WHERE entity_type = 'kop_origin' LIMIT 1"
  );
  if (revisions.length)
    throw new Error(
      'Rollback ditolak karena master Asal KOP sudah memiliki riwayat perubahan.'
    );
  await queryInterface.dropTable('kop_origin_masters');
  await queryInterface.sequelize.query(
    "ALTER TABLE `master_revisions` MODIFY `entity_type` ENUM('account','department','pic_mapping','depo_cabang') NOT NULL"
  );
}

module.exports = { up, down };
