const pool = require('../config/db');
const queries = require('../generated/queries/conf_boletim');

module.exports = {
  list: async (req, res) => {
    const [anosRows] = await pool.query(
      'SELECT DISTINCT ano FROM conf_boletim WHERE ano IS NOT NULL ORDER BY ano DESC'
    );
    const anos = anosRows.map(r => r.ano);
    const [bimestres] = await pool.query('SELECT cod, descricao FROM Bimestre ORDER BY ordem, descricao');

    const anoSelecionado = (req.query.ano && String(req.query.ano).trim())
      ? Number(req.query.ano)
      : null;

    let rows = [];
    if (anoSelecionado !== null && !Number.isNaN(anoSelecionado)) {
      const [filteredRows] = await pool.query(
        `
        SELECT
          cb.cod,
          cb.ano,
          cb.cod_controle_nota,
          b.descricao AS descricao_bimestre
        FROM conf_boletim cb
        LEFT JOIN Bimestre b ON b.cod = cb.cod_controle_nota
        WHERE cb.ano = ?
        LIMIT 200
        `,
        [anoSelecionado]
      );
      rows = filteredRows;
    }

    res.render('conf_boletim/index', {
      conf_boletim: rows,
      anos,
      bimestres,
      anoSelecionado,
      user: req.session.user
    });
  },
  newForm: async (req, res) => {
    const [bimestres] = await pool.query('SELECT cod, descricao FROM Bimestre ORDER BY ordem, descricao');
    res.render('conf_boletim/form', { item: {}, bimestres, user: req.session.user });
  },
  create: async (req, res) => {
    try {
      // montar valores na ordem das colunas (exceto auto_increment)
      const vals = [req.body['cod'] || null, req.body['ano'], req.body['cod_controle_nota']];
      await pool.query(queries.insert, vals);

      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ success: true, message: 'Registro criado com sucesso.' });
      }

      res.redirect('/conf_boletim');
    } catch (error) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(400).json({ success: false, message: error.message });
      }
      res.status(400).send(error.message);
    }
  },
  view: async (req, res) => {
    const [rows] = await pool.query(
      `
      SELECT
        cb.cod,
        cb.ano,
        cb.cod_controle_nota,
        b.descricao AS descricao_bimestre
      FROM conf_boletim cb
      LEFT JOIN Bimestre b ON b.cod = cb.cod_controle_nota
      WHERE cb.cod = ?
      `,
      [req.params.id]
    );
    res.render('conf_boletim/view', { item: rows[0], user: req.session.user });
  },
  editForm: async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM conf_boletim WHERE cod = ?', [req.params.id]);
    const [bimestres] = await pool.query('SELECT cod, descricao FROM Bimestre ORDER BY ordem, descricao');
    res.render('conf_boletim/form', { item: rows[0], bimestres, user: req.session.user });
  },
  update: async (req, res) => {
    const vals = [req.params.id, req.body['ano'], req.body['cod_controle_nota'] , req.params.id];
    await pool.query(queries.update, vals);
    res.redirect('/conf_boletim');
  },
  remove: async (req, res) => {
    await pool.query(queries.delete, [req.params.id]);
    res.redirect('/conf_boletim');
  }
};
