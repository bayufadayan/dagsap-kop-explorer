import sequelize from '#config/db.config';
import { DataTypes } from 'sequelize';
import KopRecordModel from './kop-record.js';
import KopImportSessionModel from './kop-import-session.js';
import KopImportRowModel from './kop-import-row.js';

const db = {
  KopRecord: KopRecordModel(sequelize, DataTypes),
  KopImportSession: KopImportSessionModel(sequelize, DataTypes),
  KopImportRow: KopImportRowModel(sequelize, DataTypes),
};

Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;

export default db;
