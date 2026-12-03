async function up(queryInterface) {
  await queryInterface.sequelize.query(
    'RENAME TABLE `departments` TO `divisions`, `depo_cabang_masters` TO `department_masters`'
  );
}

async function down(queryInterface) {
  await queryInterface.sequelize.query(
    'RENAME TABLE `divisions` TO `departments`, `department_masters` TO `depo_cabang_masters`'
  );
}

module.exports = { up, down };
