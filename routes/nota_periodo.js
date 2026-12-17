const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/nota_periodo');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('nota_periodo_view'), ctrl.list);
router.post('/salvar-lote', ensureAuth, checkPermission('nota_periodo_edit'), ctrl.saveBatch);
router.get('/novo', ensureAuth, checkPermission('nota_periodo_create'), ctrl.newForm);
router.post('/novo', ensureAuth, checkPermission('nota_periodo_create'), ctrl.create);
router.get('/:id', ensureAuth, checkPermission('nota_periodo_view'), ctrl.view);
router.get('/:id/editar', ensureAuth, checkPermission('nota_periodo_edit'), ctrl.editForm);
router.post('/:id/editar', ensureAuth, checkPermission('nota_periodo_edit'), ctrl.update);
router.post('/:id/excluir', ensureAuth, checkPermission('nota_periodo_delete'), ctrl.remove);

module.exports = router;
