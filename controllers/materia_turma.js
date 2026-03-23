const pool = require('../config/db');
const queries = require('../generated/queries/materia_turma');

module.exports = {
  list: async (req, res) => {
    const [anosRows] = await pool.query(
      'SELECT DISTINCT ano FROM materia_turma WHERE ano IS NOT NULL ORDER BY ano DESC'
    );
    const anos = anosRows.map(r => r.ano);
    const anoSelecionado = (req.query.ano && String(req.query.ano).trim())
      ? Number(req.query.ano)
      : null;
    const turmaSelecionada = (req.query.cd_turma && String(req.query.cd_turma).trim())
      ? String(req.query.cd_turma).trim()
      : null;

    const [turmas] = await pool.query(
      'SELECT cd_turma, CONCAT(numero, " - ", serie, " - ", curso) AS descricao FROM turma ORDER BY numero, serie'
    );
    const [materias] = await pool.query(
      'SELECT cd_materia, dsc_materia FROM materia ORDER BY dsc_materia'
    );

    let rows = [];
    const filtros = [];
    const params = [];

    if (anoSelecionado !== null && !Number.isNaN(anoSelecionado)) {
      filtros.push('mt.ano = ?');
      params.push(anoSelecionado);
    }

    if (turmaSelecionada !== null) {
      filtros.push('mt.cd_turma = ?');
      params.push(turmaSelecionada);
    }

    if (filtros.length) {
      const [filteredRows] = await pool.query(
        `
        SELECT
          mt.cod,
          mt.cd_turma,
          mt.ano,
          mt.cod_materia,
          mt.qtd_aula,
          mt.ordem,
          CONCAT(t.numero, ' - ', t.serie, ' - ', t.curso) AS nome_turma,
          m.dsc_materia AS nome_materia
        FROM materia_turma mt
        LEFT JOIN turma t ON t.cd_turma = mt.cd_turma
        LEFT JOIN materia m ON m.cd_materia = mt.cod_materia
        WHERE ${filtros.join(' AND ')}
        LIMIT 200
        `,
        params
      );
      rows = filteredRows;
    }

    res.render('materia_turma/index', {
      materia_turma: rows,
      anos,
      anoSelecionado,
      turmaSelecionada,
      turmas,
      materias,
      user: req.session.user
    });
  },
  create: async (req, res) => {
    try {
      const vals = [
        req.body['cd_turma'],
        req.body['ano'],
        req.body['cod_materia'],
        req.body['qtd_aula'],
        req.body['ordem']
      ];
      await pool.query(queries.insert, vals);

      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ success: true, message: 'Registro criado com sucesso.' });
      }

      res.redirect('/materia_turma');
    } catch (error) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(400).json({ success: false, message: error.message });
      }
      res.status(400).send(error.message);
    }
  },
  update: async (req, res) => {
    try {
      const vals = [
        req.body['cd_turma'],
        req.body['ano'],
        req.body['cod_materia'],
        req.body['qtd_aula'],
        req.body['ordem'],
        req.params.id
      ];

      await pool.query(queries.update, vals);

      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ success: true, message: 'Registro atualizado com sucesso.' });
      }

      res.redirect('/materia_turma');
    } catch (error) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(400).json({ success: false, message: error.message });
      }
      res.status(400).send(error.message);
    }
  },
  remove: async (req, res) => {
    try {
      await pool.query('DELETE FROM materia_turma WHERE cod = ?', [req.params.id]);

      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ success: true, message: 'Registro excluído com sucesso.' });
      }

      res.redirect('/materia_turma');
    } catch (error) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(400).json({ success: false, message: error.message });
      }
      res.status(400).send(error.message);
    }
  }
};
