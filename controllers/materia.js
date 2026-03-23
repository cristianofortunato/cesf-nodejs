const pool = require('../config/db');
const queries = require('../generated/queries/materia');

module.exports = {
  list: async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM ?? LIMIT 200', [queries.table]);
    res.render('materia/index', { materia: rows, user: req.session.user });
  },
  newForm: (req, res) => {
    res.render('materia/form', { item: {}, user: req.session.user });
  },
  create: async (req, res) => {
    // montar valores na ordem das colunas (exceto auto_increment)
    const vals = [req.body['cd_materia'], req.body['dsc_materia']];
    await pool.query(queries.insert, vals);
    res.redirect('/materia');
  },
  view: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('materia/view', { item: rows[0], user: req.session.user });
  },
  editForm: async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM ?? WHERE ?? = ? LIMIT 1', [queries.table, 'cd_materia', req.params.id]);
    res.render('materia/form', { item: rows[0], user: req.session.user });
  },
  update: async (req, res) => {
    const nome = String(req.body['dsc_materia'] || '').trim();
    if (!nome) {
      return res.status(400).send('O campo Nome da matéria é obrigatório.');
    }
    if (nome.length > 50) {
      return res.status(400).send('O Nome da matéria deve ter no máximo 50 caracteres.');
    }

    await pool.query('UPDATE materia SET dsc_materia = ? WHERE cd_materia = ?', [
      nome,
      req.params.id
    ]);
    res.redirect('/materia');
  },
  remove: async (req, res) => {
    const id = req.params.id;
    await pool.query('DELETE FROM materia WHERE cd_materia = ?', [id]);
    if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
      return res.json({ success: true });
    }
    res.redirect('/materia');
  }
};
