import sequelize from '#config/db.config';
// import { DataTypes } from 'sequelize';

// Import your models here
// import UserModel from './user.js';

const db = {};

// Initialize models here
// db.User = UserModel(sequelize, DataTypes);

Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;

export default db;
