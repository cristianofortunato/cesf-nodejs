const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/provas');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('provas_view'), ctrl.list);
router.get('/novo', ensureAuth, checkPermission('provas_create'), ctrl.newForm);
router.post('/novo', ensureAuth, checkPermission('provas_create'), ctrl.create);
router.get('/:id', ensureAuth, checkPermission('provas_view'), ctrl.view);
router.get('/:id/editar', ensureAuth, checkPermission('provas_edit'), ctrl.editForm);
router.post('/:id/editar', ensureAuth, checkPermission('provas_edit'), ctrl.update);
router.post('/:id/excluir', ensureAuth, checkPermission('provas_delete'), ctrl.remove);

module.exports = router;
