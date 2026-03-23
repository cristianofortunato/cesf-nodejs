const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/turma');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('turma_view'), ctrl.list);
router.get('/novo', ensureAuth, checkPermission('turma_create'), ctrl.newForm);
router.post('/novo', ensureAuth, checkPermission('turma_create'), ctrl.create);
router.get('/:id', ensureAuth, checkPermission('turma_view'), ctrl.view);
router.get('/:id/editar', ensureAuth, checkPermission('turma_edit'), ctrl.editForm);
router.post('/:id/editar', ensureAuth, checkPermission('turma_edit'), ctrl.update);
router.post('/:id/excluir', ensureAuth, checkPermission('turma_delete'), ctrl.remove);

module.exports = router;
