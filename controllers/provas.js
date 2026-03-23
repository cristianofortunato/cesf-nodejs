const pool = require('../config/db');
const queries = require('../generated/queries/provas');

module.exports = {
  list: async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM ?? LIMIT 200', [queries.table]);
    res.render('provas/index', { provas: rows, user: req.session.user });
  },
  newForm: (req, res) => {
    res.render('provas/form', { item: {}, user: req.session.user });
  },
  create: async (req, res) => {
    // montar valores na ordem das colunas (exceto auto_increment)
    const vals = [req.body['cod'], req.body['materia'], req.body['bimestre'], req.body['descricao'], req.body['cod_professor'], req.body['ano'], req.body['caminho'], req.body['turma'], req.body['data']];
    await pool.query(queries.insert, vals);
    res.redirect('/provas');
  },
  view: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('provas/view', { item: rows[0], user: req.session.user });
  },
  editForm: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('provas/form', { item: rows[0], user: req.session.user });
  },
  update: async (req, res) => {
    const vals = [req.body['cod'], req.body['materia'], req.body['bimestre'], req.body['descricao'], req.body['cod_professor'], req.body['ano'], req.body['caminho'], req.body['turma'], req.body['data'] , req.params.id];
    await pool.query(queries.update, vals);
    res.redirect('/provas');
  },
  remove: async (req, res) => {
    await pool.query(queries.delete, [req.params.id]);
    res.redirect('/provas');
  }
};
