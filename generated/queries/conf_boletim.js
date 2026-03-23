// Queries geradas automaticamente para tabela: conf_boletim
module.exports = {
  table: 'conf_boletim',
  primaryKey: null,
  selectAll: "SELECT * FROM `conf_boletim`;",
  selectById: null,
  insert: "INSERT INTO `conf_boletim` (`cod`, `ano`, `cod_controle_nota`) VALUES (?, ?, ?);",
  update: null,
  delete: null
};
