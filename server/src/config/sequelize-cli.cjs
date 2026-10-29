const path = require('node:path');

const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parsed = z
  .object({
    DATABASE_HOST: z.string().min(1).default('127.0.0.1'),
    DATABASE_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
    DATABASE_NAME: z.string().min(1),
    DATABASE_USER: z.string().min(1),
    DATABASE_PASSWORD: z.string(),
  })
  .safeParse(process.env);

if (!parsed.success) {
  throw new Error(
    `Environment database tidak valid: ${parsed.error.issues.map((item) => item.path.join('.')).join(', ')}`
  );
}

const env = parsed.data;
const config = {
  dialect: 'mysql',
  host: env.DATABASE_HOST,
  port: env.DATABASE_PORT,
  database: env.DATABASE_NAME,
  username: env.DATABASE_USER,
  password: env.DATABASE_PASSWORD,
  logging: false,
  timezone: '+00:00',
  dialectOptions: { timezone: 'Z', supportBigNumbers: true, bigNumberStrings: true },
  migrationStorage: 'sequelize',
  migrationStorageTableName: 'SequelizeMeta',
  seederStorage: 'sequelize',
  seederStorageTableName: 'SequelizeData',
};

module.exports = { development: config, test: config, production: config };
