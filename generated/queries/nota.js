// Queries geradas automaticamente para tabela: nota
module.exports = {
  table: 'nota',
  primaryKey: 'cd_nota',
  selectAll: "SELECT * FROM `nota`;",
  selectById: "SELECT * FROM `nota` WHERE `cd_nota` = ?;",
  insert: "INSERT INTO `nota` (`cd_aluno`, `cd_turma`, `cd_materia`, `nota`, `falta`, `flg_bi`, `flg_aprovada`, `ano_nota`) VALUES (?, ?, ?, ?, ?, ?, ?, ?);",
  update: "UPDATE `nota` SET cd_aluno = ?, cd_turma = ?, cd_materia = ?, nota = ?, falta = ?, flg_bi = ?, flg_aprovada = ?, ano_nota = ? WHERE `cd_nota` = ?;",
  delete: "DELETE FROM `nota` WHERE `cd_nota` = ?;"
};
