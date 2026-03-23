// Queries geradas automaticamente para tabela: provas
module.exports = {
  table: 'provas',
  primaryKey: null,
  selectAll: "SELECT * FROM `provas`;",
  selectById: null,
  insert: "INSERT INTO `provas` (`cod`, `materia`, `bimestre`, `descricao`, `cod_professor`, `ano`, `caminho`, `turma`, `data`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);",
  update: null,
  delete: null
};
