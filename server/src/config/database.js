import { Sequelize } from 'sequelize';

import { initModels } from '../database/models/index.js';
import { env } from './env.js';

export const sequelize = new Sequelize(
  env.DATABASE_NAME,
  env.DATABASE_USER,
  env.DATABASE_PASSWORD,
  {
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    dialect: 'mysql',
    logging: false,
    timezone: '+00:00',
    define: { freezeTableName: true, timestamps: false },
    pool: { max: 8, min: 0, acquire: 20000, idle: 10000 },
    dialectOptions: { timezone: 'Z', supportBigNumbers: true, bigNumberStrings: true },
  }
);
export const db = initModels(sequelize);
// Database structure must be changed only via migrations; NEVER call sequelize.sync({ alter: true }).
