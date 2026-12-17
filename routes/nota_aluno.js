const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/nota_aluno');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('nota_view'), ctrl.list);
router.post('/salvar-lote', ensureAuth, checkPermission('nota_edit'), ctrl.saveBatch);

module.exports = router;