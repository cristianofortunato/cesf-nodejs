const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/materia_turma');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('materia_turma_view'), ctrl.list);
router.post('/novo', ensureAuth, checkPermission('materia_turma_create'), ctrl.create);
router.post('/:id/editar', ensureAuth, checkPermission('materia_turma_edit'), ctrl.update);
router.post('/:id/excluir', ensureAuth, checkPermission('materia_turma_delete'), ctrl.remove);

module.exports = router;
