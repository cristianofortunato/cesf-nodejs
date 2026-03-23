const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/turma_ano');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('turma_ano_view'), ctrl.list);

// Endpoints de API para comboboxes e busca
router.get('/api/anos', ensureAuth, checkPermission('turma_ano_view'), ctrl.getAnos);
router.get('/api/turmas', ensureAuth, checkPermission('turma_ano_view'), ctrl.getTurmas);
router.get('/api/buscar', ensureAuth, checkPermission('turma_ano_view'), ctrl.buscar);
router.get('/api/alunos', ensureAuth, checkPermission('turma_ano_view'), ctrl.buscarAlunos);
router.get('/api/verificar', ensureAuth, checkPermission('turma_ano_view'), ctrl.verificarDuplicata);

router.get('/novo', ensureAuth, checkPermission('turma_ano_create'), ctrl.newForm);
router.post('/novo', ensureAuth, checkPermission('turma_ano_create'), ctrl.create);
router.get('/:id', ensureAuth, checkPermission('turma_ano_view'), ctrl.view);
router.get('/:id/editar', ensureAuth, checkPermission('turma_ano_edit'), ctrl.editForm);
router.post('/:id/editar', ensureAuth, checkPermission('turma_ano_edit'), ctrl.update);
router.post('/:id/excluir', ensureAuth, checkPermission('turma_ano_delete'), ctrl.remove);

module.exports = router;
