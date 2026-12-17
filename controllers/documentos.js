const documentos = require('../services/documentos');
const { buildBoletimViewModel } = require('../services/boletim');

async function mapao(req, res) {
  const options = documentos.normalizeOptions(req.query);
  const selectedIds = String(req.query.alunos || '')
    .split(',')
    .map(Number)
    .filter(value => Number.isInteger(value) && value > 0);
  const filters = await documentos.getFilters(options.ano);
  const report = await documentos.buildMapao(options, selectedIds);
  const turmaSelecionada = filters.turmas.find(turma => String(turma.cd_turma) === options.turma);
  res.render('documentos/mapao', {
    user: req.session.user,
    printMode: req.query.print === '1',
    ...filters,
    ...report,
    turmaLabel: turmaSelecionada ? turmaSelecionada.descricao : '',
    options
  });
}

async function fichaIndividual(req, res) {
  const options = documentos.normalizeOptions(req.query);
  const filters = await documentos.getFilters(options.ano);
  const alunoId = Number(req.query.aluno_id || 0);
  const report = await documentos.buildFicha(alunoId, options.ano);
  const students = options.ano ? await documentos.getStudents(options) : [];
  let boletim = null;
  if (alunoId && options.ano && report.matriculas.length) {
    const matricula = report.matriculas.find(item => String(item.ano) === options.ano) || report.matriculas[0];
    if (matricula && matricula.cd_turma) {
      const boletimModel = await buildBoletimViewModel({
        printMode: true,
        selectedAlunoIds: [alunoId],
        anoSelecionado: options.ano,
        turmaSelecionada: String(matricula.cd_turma)
      });
      boletim = boletimModel.boletins[0] || null;
    }
  }
  res.render('documentos/ficha_individual', { user: req.session.user, printMode: req.query.print === '1', ...filters, ...report, boletim, students, options });
}

module.exports = { mapao, fichaIndividual };
