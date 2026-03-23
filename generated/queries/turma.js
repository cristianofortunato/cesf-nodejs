// Queries geradas automaticamente para tabela: turma
module.exports = {
  table: 'turma',
  primaryKey: null,
  selectAll: "SELECT * FROM `turma`;",
  selectById: null,
  insert: "INSERT INTO `turma` (`cd_turma`, `numero`, `serie`, `curso`, `turno`) VALUES (?, ?, ?, ?, ?);",
  update: null,
  delete: null
};
