import { randomUUID } from 'node:crypto';

import bcrypt from 'bcryptjs';

import { db,sequelize } from '../config/database.js';
import { PERMISSIONS } from '../shared/permissions.js';

const username = process.env.ADMIN_BOOTSTRAP_USERNAME?.trim();
const displayName = process.env.ADMIN_BOOTSTRAP_DISPLAY_NAME?.trim() || 'Administrator';
const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
if (!username || !password || password.length < 14) {
  console.error(
    'Set ADMIN_BOOTSTRAP_USERNAME dan ADMIN_BOOTSTRAP_PASSWORD (minimal 14 karakter) di environment.'
  );
  process.exit(1);
}
try {
  await sequelize.authenticate();
  await sequelize.transaction(async (transaction) => {
    const count = await db.users.count({ transaction });
    if (count > 0)
      throw new Error(
        'Bootstrap hanya boleh ketika belum ada user. Tidak membuat akun Admin tambahan.'
      );
    const permissions = await db.permissions.findAll({ transaction });
    if (permissions.length !== PERMISSIONS.length)
      throw new Error('Jalankan npm run db:seed terlebih dahulu.');
    const userId = randomUUID();
    await db.users.create(
      {
        id: userId,
        username,
        display_name: displayName,
        password_hash: await bcrypt.hash(password, 12),
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      { transaction }
    );
    await db.user_permissions.bulkCreate(
      permissions.map((permission) => ({
        id: randomUUID(),
        user_id: userId,
        permission_id: permission.id,
        created_at: new Date(),
      })),
      { transaction }
    );
    await db.access_audit_logs.create(
      {
        id: randomUUID(),
        event_type: 'user.permissions_updated',
        target_user_id: userId,
        performed_by_user_id: null,
        access_session_id: null,
        actor_label_snapshot: 'system/bootstrap',
        before_data: [],
        after_data: permissions.map((permission) => permission.code),
        reason: 'Bootstrap akun pengelola pertama',
        created_at: new Date(),
      },
      { transaction }
    );
  });
  console.log(
    'Akun pengelola pertama berhasil dibuat. Hapus ADMIN_BOOTSTRAP_PASSWORD dari environment.'
  );
} catch (error) {
  console.error('Bootstrap gagal:', error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
