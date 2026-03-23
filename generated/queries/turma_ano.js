// Queries geradas automaticamente para tabela: turma_ano
module.exports = {
  table: 'turma_ano',
  primaryKey: 'cod',
  selectAll: "SELECT * FROM `turma_ano`;",
  selectById: "SELECT * FROM `turma_ano` WHERE `cod` = ?;",
  insert: "INSERT INTO `turma_ano` (`cd_turma`, `cd_aluno`, `ano`, `nr_diario`) VALUES (?, ?, ?, ?);",
  update: "UPDATE `turma_ano` SET cd_turma = ?, cd_aluno = ?, ano = ?, nr_diario = ? WHERE `cod` = ?;",
  delete: "DELETE FROM `turma_ano` WHERE `cod` = ?;"
};
