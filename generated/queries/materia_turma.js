// Queries geradas automaticamente para tabela: materia_turma
module.exports = {
  table: 'materia_turma',
  primaryKey: 'cod',
  selectAll: "SELECT * FROM `materia_turma`;",
  selectById: "SELECT * FROM `materia_turma` WHERE `cod` = ?;",
  insert: "INSERT INTO `materia_turma` (`cd_turma`, `ano`, `cod_materia`, `qtd_aula`, `ordem`) VALUES (?, ?, ?, ?, ?);",
  update: "UPDATE `materia_turma` SET cd_turma = ?, ano = ?, cod_materia = ?, qtd_aula = ?, ordem = ? WHERE `cod` = ?;",
  delete: "DELETE FROM `materia_turma` WHERE `cod` = ?;"
};
