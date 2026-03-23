const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/impressao_boletim');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('nota_view'), ctrl.list);

module.exports = router;