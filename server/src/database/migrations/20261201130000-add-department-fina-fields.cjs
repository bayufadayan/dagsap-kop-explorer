async function up(queryInterface, DataTypes) {
  for (const field of ['fina_department_code', 'fina_parent_department_code', 'parent_department_name'])
    await queryInterface.addColumn('department_masters', field, { type: DataTypes.STRING(150), allowNull: true });
}

async function down(queryInterface) {
  for (const field of ['parent_department_name', 'fina_parent_department_code', 'fina_department_code'])
    await queryInterface.removeColumn('department_masters', field);
}

module.exports = { up, down };
