const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/professores');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('roles:2,9'), ctrl.list);
router.get('/buscar', ensureAuth, checkPermission('roles:2,9'), ctrl.buscar);
router.get('/:id/detalhes', ensureAuth, checkPermission('roles:2,9'), ctrl.detalhes);

module.exports = router;
