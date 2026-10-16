import { app } from './app.js';
import { sequelize } from './config/database.js';
import { env } from './config/env.js';

try {
  await sequelize.authenticate();
  const server = app.listen(env.PORT, () =>
    console.log(`KOP API berjalan di http://localhost:${env.PORT}`)
  );
  const shutdown = () =>
    server.close(async () => {
      await sequelize.close();
      process.exit(0);
    });
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
} catch (error) {
  console.error('Tidak dapat membuka server:', error.message);
  process.exitCode = 1;
  await sequelize.close();
}
