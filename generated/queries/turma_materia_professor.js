// Queries geradas automaticamente para tabela: turma_materia_professor
module.exports = {
  table: 'turma_materia_professor',
  primaryKey: null,
  selectAll: "SELECT * FROM `turma_materia_professor`;",
  selectById: null,
  insert: "INSERT INTO `turma_materia_professor` (`cod`, `cd_turma`, `cd_usuario`, `ano`, `cd_materia`) VALUES (?, ?, ?, ?, ?);",
  update: null,
  delete: null
};
