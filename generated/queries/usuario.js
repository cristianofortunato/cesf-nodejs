// Queries geradas automaticamente para tabela: usuario
module.exports = {
  table: 'usuario',
  primaryKey: null,
  selectAll: "SELECT * FROM `usuario`;",
  selectById: null,
  insert: "INSERT INTO `usuario` (`cod`, `nr_matricula`, `dt_nascimento`, `nome`, `senha`, `perfildousuario`, `foto`, `sexo`, `transferido`, `data_transferencia`, `nome_pai`, `cpf_pai`, `ci_pai`, `nome_mae`, `cpf_mae`, `ci_mae`, `endereco`, `bairro`, `cidade`, `telefone1`, `telefone2`, `email`, `cep`, `nascimento`, `estado_civil`, `nacionalidade`, `naturalidade`, `ctps`, `ci`, `formacao`, `grau_instrucao`, `cargo`, `saida`, `admissao`, `cpf_responsavel`, `responsavel`, `ci_responsavel`, `prof_responsavel`, `numero`, `complemento`, `raca`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);",
  update: null,
  delete: null
};
