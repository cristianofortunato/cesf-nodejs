const pool = require('../config/db');
const queries = require('../generated/queries/nota_periodo');

module.exports = {
  list: async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM ?? LIMIT 200', [queries.table]);
    res.render('nota_periodo/index', { nota_periodo: rows, user: req.session.user });
  },
  newForm: (req, res) => {
    res.render('nota_periodo/form', { item: {}, user: req.session.user });
  },
  create: async (req, res) => {
    // montar valores na ordem das colunas (exceto auto_increment)
    const vals = [req.body['cd_nota_periodo'], req.body['flg_bi'], req.body['dt_inicio'], req.body['dt_termino']];
    await pool.query(queries.insert, vals);
    res.redirect('/nota_periodo');
  },
  view: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('nota_periodo/view', { item: rows[0], user: req.session.user });
  },
  editForm: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('nota_periodo/form', { item: rows[0], user: req.session.user });
  },
  update: async (req, res) => {
    const vals = [req.body['cd_nota_periodo'], req.body['flg_bi'], req.body['dt_inicio'], req.body['dt_termino'] , req.params.id];
    await pool.query(queries.update, vals);
    res.redirect('/nota_periodo');
  },
  remove: async (req, res) => {
    await pool.query(queries.delete, [req.params.id]);
    res.redirect('/nota_periodo');
  }
};
