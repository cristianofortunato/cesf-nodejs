const pool = require('../config/db');
const queries = require('../generated/queries/Bimestre');

module.exports = {
  list: async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM ?? LIMIT 200', [queries.table]);
    res.render('Bimestre/index', { bimestre: rows, user: req.session.user });
  },
  exists: async (req, res) => {
    const [rows] = await pool.query('SELECT cod FROM ?? WHERE cod = ? LIMIT 1', [queries.table, req.params.cod]);
    return res.json({ exists: rows.length > 0 });
  },
  create: async (req, res) => {
    const vals = [req.body['cod'], req.body['descricao'], req.body['flg_final'], req.body['ordem']];
    await pool.query(queries.insert, vals);
    res.redirect('/Bimestre');
  },
  update: async (req, res) => {
    if (queries.update) {
      const vals = [req.body['cod'], req.body['descricao'], req.body['flg_final'], req.body['ordem'], req.params.id];
      await pool.query(queries.update, vals);
    } else {
      await pool.query(
        'UPDATE ?? SET descricao = ?, flg_final = ?, ordem = ? WHERE cod = ?',
        [queries.table, req.body['descricao'], req.body['flg_final'], req.body['ordem'], req.params.id]
      );
    }
    res.redirect('/Bimestre');
  },
  remove: async (req, res) => {
    if (queries.delete) {
      await pool.query(queries.delete, [req.params.id]);
    } else {
      await pool.query('DELETE FROM ?? WHERE cod = ?', [queries.table, req.params.id]);
    }
    res.redirect('/Bimestre');
  }
};
