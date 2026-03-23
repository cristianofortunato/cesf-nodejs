const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/Bimestre');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('bimestre_view'), ctrl.list);
router.get('/existe/:cod', ensureAuth, checkPermission('bimestre_create'), ctrl.exists);
router.post('/novo', ensureAuth, checkPermission('bimestre_create'), ctrl.create);
router.post('/:id/editar', ensureAuth, checkPermission('bimestre_edit'), ctrl.update);
router.post('/:id/excluir', ensureAuth, checkPermission('bimestre_delete'), ctrl.remove);

module.exports = router;
