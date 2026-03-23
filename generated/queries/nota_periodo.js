// Queries geradas automaticamente para tabela: nota_periodo
module.exports = {
  table: 'nota_periodo',
  primaryKey: null,
  selectAll: "SELECT * FROM `nota_periodo`;",
  selectById: null,
  insert: "INSERT INTO `nota_periodo` (`cd_nota_periodo`, `flg_bi`, `dt_inicio`, `dt_termino`) VALUES (?, ?, ?, ?);",
  update: null,
  delete: null
};
