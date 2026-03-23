const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/historico_escolar');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/sugestoes', ensureAuth, checkPermission('nota_view'), ctrl.suggest);
router.get('/', ensureAuth, checkPermission('nota_view'), ctrl.list);

module.exports = router;
