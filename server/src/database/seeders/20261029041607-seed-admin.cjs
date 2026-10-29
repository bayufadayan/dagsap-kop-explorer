const { randomUUID } = require('node:crypto');

const bcrypt = require('bcryptjs');

async function up(queryInterface) {
  const { initModels } = await import('../models/index.js');
  const { PERMISSIONS } = await import('../../shared/permissions.js');
  const sequelize = queryInterface.sequelize;
  const db = initModels(sequelize);
  const username = process.env.ADMIN_BOOTSTRAP_USERNAME?.trim() || 'admin';
  const displayName = process.env.ADMIN_BOOTSTRAP_DISPLAY_NAME?.trim() || 'Administrator';

  return sequelize.transaction(async (transaction) => {
    const existing = await db.users.findOne({ where: { username }, transaction });
    if (existing) {
      console.log('Akun admin sudah ada; password dan permission tidak diubah.');
      return { created: false };
    }
    if ((await db.users.count({ transaction })) > 0) {
      throw new Error('Seeder admin hanya untuk database yang belum memiliki user.');
    }
    const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
    if (!password || password.length < 14) {
      throw new Error('Isi ADMIN_BOOTSTRAP_PASSWORD minimal 14 karakter di server/.env.');
    }
    if (username.length > 80 || displayName.length > 150) {
      throw new Error(
        'Username maksimal 80 karakter dan nama tampilan maksimal 150 karakter.'
      );
    }
    const codes = PERMISSIONS.map(([code]) => code);
    const permissions = await db.permissions.findAll({
      where: { code: codes },
      transaction,
    });
    if (permissions.length !== codes.length) {
      throw new Error('Katalog permission belum lengkap. Jalankan npm run db:seed dahulu.');
    }

    const id = randomUUID();
    const now = new Date();
    await db.users.create(
      {
        id,
        username,
        display_name: displayName,
        password_hash: await bcrypt.hash(password, 12),
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      { transaction }
    );
    await db.user_permissions.bulkCreate(
      permissions.map((permission) => ({
        id: randomUUID(),
        user_id: id,
        permission_id: permission.id,
        created_at: now,
      })),
      { transaction }
    );
    await db.access_audit_logs.create(
      {
        id: randomUUID(),
        event_type: 'user.permissions_updated',
        target_user_id: id,
        performed_by_user_id: null,
        access_session_id: null,
        actor_label_snapshot: 'system/seeder',
        before_data: [],
        after_data: permissions.map((permission) => permission.code),
        reason: 'Seed akun pengelola pertama',
        created_at: now,
      },
      { transaction }
    );
    return { created: true };
  });
}

async function down() {
  throw new Error(
    'Seeder admin tidak dapat di-undo otomatis karena akun terhubung ke audit akses.'
  );
}

module.exports = { up, down };
