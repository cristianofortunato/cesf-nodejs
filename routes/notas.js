const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('notas_view'), async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM notas LIMIT 200');
  res.render('notas/index', { notas: rows, user: req.session.user });
});

module.exports = router;
