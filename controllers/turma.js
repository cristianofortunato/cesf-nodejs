const pool = require('../config/db');
const queries = require('../generated/queries/turma');

module.exports = {
  list: async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM ?? LIMIT 200', [queries.table]);
    res.render('turma/index', { turma: rows, user: req.session.user });
  },
  newForm: (req, res) => {
    res.render('turma/form', { item: {}, user: req.session.user });
  },
  create: async (req, res) => {
    const vals = [req.body['numero'], req.body['serie'], req.body['curso'], req.body['turno']];
    await pool.query('INSERT INTO `turma` (`numero`, `serie`, `curso`, `turno`) VALUES (?, ?, ?, ?)', vals);
    res.redirect('/turma');
  },
  view: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('turma/view', { item: rows[0], user: req.session.user });
  },
  editForm: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('turma/form', { item: rows[0], user: req.session.user });
  },
  update: async (req, res) => {
    const vals = [req.body['numero'], req.body['serie'], req.body['curso'], req.body['turno'], req.params.id];
    await pool.query('UPDATE `turma` SET `numero` = ?, `serie` = ?, `curso` = ?, `turno` = ? WHERE `cd_turma` = ?', vals);
    res.redirect('/turma');
  },
  remove: async (req, res) => {
    await pool.query('DELETE FROM `turma` WHERE `cd_turma` = ?', [req.params.id]);
    res.redirect('/turma');
  }
};
