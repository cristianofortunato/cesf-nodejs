const financeiroService = require('../services/financeiro');

function buildRedirectQuery(req) {
  const ano = String(req.body.ano || req.query.ano || '').trim();
  const mes = String(req.body.mes || req.query.mes || '').trim();
  const status = String(req.body.status || req.query.status || '').trim();
  const aluno = String(req.body.aluno || req.query.aluno || '').trim();
  const turma = String(req.body.turma || req.query.turma || '').trim();
  const params = new URLSearchParams();
  if (ano) params.set('ano', ano);
  if (mes) params.set('mes', mes);
  if (status) params.set('status', status);
  if (aluno) params.set('aluno', aluno);
  if (turma) params.set('turma', turma);
  return params;
}

function redirectWithMessage(req, res, type, message) {
  const params = buildRedirectQuery(req);
  params.set('flashType', type);
  params.set('flashMessage', message);
  return res.redirect(`/financeiro?${params.toString()}`);
}

module.exports = {
  list: async (req, res) => {
    await financeiroService.ensureFinanceiroSchema();

    const dashboard = await financeiroService.getDashboardData({
      ano: req.query.ano,
      mes: req.query.mes,
      status: req.query.status,
      aluno: req.query.aluno,
      turma: req.query.turma
    });

    return res.render('financeiro/index', {
      ...dashboard,
      flashType: String(req.query.flashType || '').trim(),
      flashMessage: String(req.query.flashMessage || '').trim(),
      user: req.session.user
    });
  },

  saveConfig: async (req, res) => {
    try {
      await financeiroService.saveConfig(req.body || {});
      return redirectWithMessage(req, res, 'success', 'Configuracao financeira salva com sucesso.');
    } catch (error) {
      return redirectWithMessage(req, res, 'error', error.message || 'Falha ao salvar configuracao financeira.');
    }
  },

  removeConfig: async (req, res) => {
    try {
      await financeiroService.deleteConfig(req.params.id);
      return redirectWithMessage(req, res, 'success', 'Configuracao financeira removida com sucesso.');
    } catch (error) {
      return redirectWithMessage(req, res, 'error', error.message || 'Falha ao remover configuracao financeira.');
    }
  },

  saveAlunoOverride: async (req, res) => {
    try {
      await financeiroService.saveAlunoOverride(req.body || {});
      return redirectWithMessage(req, res, 'success', 'Desconto individual salvo com sucesso.');
    } catch (error) {
      return redirectWithMessage(req, res, 'error', error.message || 'Falha ao salvar desconto individual.');
    }
  },

  removeAlunoOverride: async (req, res) => {
    try {
      await financeiroService.deleteAlunoOverride(req.params.id);
      return redirectWithMessage(req, res, 'success', 'Desconto individual removido com sucesso.');
    } catch (error) {
      return redirectWithMessage(req, res, 'error', error.message || 'Falha ao remover desconto individual.');
    }
  },

  generateCharges: async (req, res) => {
    try {
      const result = await financeiroService.generateMonthlyCharges({
        ano: req.body.ano,
        mes: req.body.mes,
        turma: req.body.turma
      });
      return redirectWithMessage(req, res, 'success', `Cobrancas processadas: ${result.total}. Novas: ${result.created}. Atualizadas: ${result.updated}. Removidas (transferidos): ${result.removed}.`);
    } catch (error) {
      return redirectWithMessage(req, res, 'error', error.message || 'Falha ao gerar cobrancas do mes.');
    }
  },

  payCharge: async (req, res) => {
    try {
      await financeiroService.registerPayment(req.params.id, req.body || {}, req.session?.user?.id);
      return redirectWithMessage(req, res, 'success', 'Pagamento registrado com sucesso.');
    } catch (error) {
      return redirectWithMessage(req, res, 'error', error.message || 'Falha ao registrar pagamento.');
    }
  },

  removePayment: async (req, res) => {
    try {
      await financeiroService.removePayment(req.params.id);
      return redirectWithMessage(req, res, 'success', 'Baixa removida e cobranca reaberta com sucesso.');
    } catch (error) {
      return redirectWithMessage(req, res, 'error', error.message || 'Falha ao remover baixa do pagamento.');
    }
  }
};