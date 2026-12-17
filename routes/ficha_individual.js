const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/documentos');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('nota_view'), ctrl.fichaIndividual);
module.exports = router;
