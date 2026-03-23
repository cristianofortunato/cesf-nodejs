const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/conf_boletim');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('conf_boletim_view'), ctrl.list);
router.get('/novo', ensureAuth, checkPermission('conf_boletim_create'), ctrl.newForm);
router.post('/novo', ensureAuth, checkPermission('conf_boletim_create'), ctrl.create);
router.post('/:id/excluir', ensureAuth, checkPermission('conf_boletim_delete'), ctrl.remove);

module.exports = router;
