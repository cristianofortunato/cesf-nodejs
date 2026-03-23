const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/materia');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('materia_view'), ctrl.list);
router.get('/novo', ensureAuth, checkPermission('materia_create'), ctrl.newForm);
router.post('/novo', ensureAuth, checkPermission('materia_create'), ctrl.create);
router.get('/:id', ensureAuth, checkPermission('materia_view'), ctrl.view);
router.get('/:id/editar', ensureAuth, checkPermission('materia_edit'), ctrl.editForm);
router.post('/:id/editar', ensureAuth, checkPermission('materia_edit'), ctrl.update);
router.post('/:id/excluir', ensureAuth, checkPermission('materia_delete'), ctrl.remove);

module.exports = router;
