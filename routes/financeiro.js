const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/financeiro');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('financeiro_view'), ctrl.list);
router.post('/configuracoes', ensureAuth, checkPermission('financeiro_edit'), ctrl.saveConfig);
router.post('/configuracoes/:id/excluir', ensureAuth, checkPermission('financeiro_delete'), ctrl.removeConfig);
router.post('/alunos', ensureAuth, checkPermission('financeiro_edit'), ctrl.saveAlunoOverride);
router.post('/alunos/:id/excluir', ensureAuth, checkPermission('financeiro_delete'), ctrl.removeAlunoOverride);
router.post('/gerar', ensureAuth, checkPermission('financeiro_edit'), ctrl.generateCharges);
router.post('/cobrancas/:id/pagar', ensureAuth, checkPermission('financeiro_edit'), ctrl.payCharge);
router.post('/cobrancas/:id/remover-baixa', ensureAuth, checkPermission('financeiro_edit'), ctrl.removePayment);

module.exports = router;