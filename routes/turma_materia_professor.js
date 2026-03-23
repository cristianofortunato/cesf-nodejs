const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/turma_materia_professor');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('turma_materia_professor_view'), ctrl.list);
router.get('/dados', ensureAuth, checkPermission('turma_materia_professor_view'), ctrl.getDados);
router.get('/novo', ensureAuth, checkPermission('turma_materia_professor_create'), ctrl.newForm);
router.post('/novo', ensureAuth, checkPermission('turma_materia_professor_create'), ctrl.create);
router.get('/:id', ensureAuth, checkPermission('turma_materia_professor_view'), ctrl.view);
router.get('/:id/editar', ensureAuth, checkPermission('turma_materia_professor_edit'), ctrl.editForm);
router.post('/:id/editar', ensureAuth, checkPermission('turma_materia_professor_edit'), ctrl.update);
router.post('/:id/excluir', ensureAuth, checkPermission('turma_materia_professor_delete'), ctrl.remove);

module.exports = router;
