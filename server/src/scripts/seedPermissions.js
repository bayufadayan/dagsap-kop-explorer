import { randomUUID } from 'node:crypto';

import { db,sequelize } from '../config/database.js';
import { PERMISSIONS } from '../shared/permissions.js';

try {
  await sequelize.authenticate();
  await sequelize.transaction(async (transaction) => {
    for (const [code, name, canShare] of PERMISSIONS) {
      const [permission] = await db.permissions.findOrCreate({
        where: { code },
        defaults: {
          id: randomUUID(),
          code,
          name,
          can_assign_to_share: canShare,
          created_at: new Date(),
        },
        transaction,
      });
      if (permission.name !== name || permission.can_assign_to_share !== canShare) {
        await permission.update({ name, can_assign_to_share: canShare }, { transaction });
      }
    }
  });
  console.log(`${PERMISSIONS.length} permissions disinkronkan (idempotent).`);
} catch (error) {
  console.error('Seed permission gagal:', error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
