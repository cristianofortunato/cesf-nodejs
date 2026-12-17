const { buildBoletimViewModel } = require('../services/boletim');

module.exports = {
  list: async (req, res) => {
    const selectedAlunoIds = String(req.query.alunos || '')
      .split(',')
      .map(value => Number(String(value).trim()))
      .filter(value => Number.isInteger(value) && value > 0);
    const viewModel = await buildBoletimViewModel({
      printMode: String(req.query.print || '').trim() === '1',
      selectedAlunoIds,
      anoSelecionado: req.query.ano,
      alunoFiltro: req.query.aluno,
      turmaSelecionada: req.query.cd_turma
    });

    res.render('impressao_boletim/index', {
      ...viewModel,
      user: req.session.user
    });
  }
};