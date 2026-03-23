const pool = require('../config/db');
const queries = require('../generated/queries/turma_materia_professor');

module.exports = {
  list: async (req, res) => {
    const [anosRows] = await pool.query(
      'SELECT DISTINCT ano FROM turma_materia_professor WHERE ano IS NOT NULL ORDER BY ano DESC'
    );
    const anos = anosRows.map(r => r.ano);
    const anoSelecionado = req.query.ano ? Number(req.query.ano) : (anos[0] || null);

    const [turmasRows] = await pool.query(
      'SELECT t.cd_turma, CONCAT(t.numero, " - ", t.serie, " - ", t.curso) AS descricao FROM turma_materia_professor tmp LEFT JOIN turma t ON t.cd_turma = tmp.cd_turma WHERE t.cd_turma IS NOT NULL GROUP BY t.cd_turma, t.numero, t.serie, t.curso ORDER BY t.numero'
    );
    const turmas = turmasRows || [];
    const turmaSelecionada = (req.query.turma && String(req.query.turma).trim()) ? String(req.query.turma).trim() : null;

    let whereConditions = [];
    let params = [];
    if (anoSelecionado !== null) {
      whereConditions.push('tmp.ano = ?');
      params.push(anoSelecionado);
    }
    if (turmaSelecionada) {
      whereConditions.push('tmp.cd_turma = ?');
      params.push(turmaSelecionada);
    }
    const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';

    const [rows] = await pool.query(`
      SELECT
        tmp.cod,
        tmp.ano,
        CONCAT(t.numero, ' - ', t.serie, ' - ', t.curso) AS nome_turma,
        u.nome AS nome_usuario,
        m.dsc_materia AS nome_materia
      FROM turma_materia_professor tmp
      LEFT JOIN turma t ON t.cd_turma = tmp.cd_turma
      LEFT JOIN usuario u ON u.cod = tmp.cd_usuario
      LEFT JOIN materia m ON m.cd_materia = tmp.cd_materia
      ${whereClause}
      LIMIT 200
    `, params);
    res.render('turma_materia_professor/index', { turma_materia_professor: rows, anos, anoSelecionado, turmas, turmaSelecionada, user: req.session.user });
  },
  getDados: async (req, res) => {
    const [turmas] = await pool.query('SELECT cd_turma, CONCAT(numero, " - ", serie, " - ", curso) as descricao FROM turma ORDER BY numero');
    const [usuarios] = await pool.query('SELECT cod, nome FROM usuario WHERE perfildousuario = 2 ORDER BY nome');
    const [materias] = await pool.query('SELECT cd_materia, dsc_materia FROM materia ORDER BY dsc_materia');
    res.json({ turmas, usuarios, materias });
  },
  newForm: (req, res) => {
    res.render('turma_materia_professor/form', { item: {}, user: req.session.user });
  },
  create: async (req, res) => {
    try {
      const vals = [req.body['cd_turma'], req.body['cd_usuario'], req.body['ano'], req.body['cd_materia']];
      await pool.query('INSERT INTO turma_materia_professor (cd_turma, cd_usuario, ano, cd_materia) VALUES (?, ?, ?, ?)', vals);
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ success: true, message: 'Registro criado com sucesso' });
      }
      res.redirect('/turma_materia_professor');
    } catch (error) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(400).json({ success: false, message: error.message });
      }
      res.status(400).send(error.message);
    }
  },
  view: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('turma_materia_professor/view', { item: rows[0], user: req.session.user });
  },
  editForm: async (req, res) => {
    try {
      const [rows] = await pool.query('SELECT * FROM turma_materia_professor WHERE cod = ?', [req.params.id]);
      if (!rows[0]) return res.status(404).json({ success: false, message: 'Registro não encontrado' });
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ success: true, item: rows[0] });
      }
      res.render('turma_materia_professor/form', { item: rows[0], user: req.session.user });
    } catch (error) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(400).json({ success: false, message: error.message });
      }
      res.status(400).send(error.message);
    }
  },
  update: async (req, res) => {
    try {
      const vals = [req.body['cd_turma'], req.body['cd_usuario'], req.body['ano'], req.body['cd_materia'], req.params.id];
      await pool.query('UPDATE turma_materia_professor SET cd_turma = ?, cd_usuario = ?, ano = ?, cd_materia = ? WHERE cod = ?', vals);
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ success: true, message: 'Registro atualizado com sucesso' });
      }
      res.redirect('/turma_materia_professor');
    } catch (error) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(400).json({ success: false, message: error.message });
      }
      res.status(400).send(error.message);
    }
  },
  remove: async (req, res) => {
    await pool.query(queries.delete, [req.params.id]);
    res.redirect('/turma_materia_professor');
  }
};
