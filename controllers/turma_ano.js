const pool = require('../config/db');
const queries = require('../generated/queries/turma_ano');

async function findExistingEnrollment(cdAluno, ano) {
  const [rows] = await pool.query(
    `
      SELECT ta.cod, ta.cd_turma, ta.cd_aluno, ta.ano, t.numero, t.serie, t.curso, t.turno
      FROM turma_ano ta
      LEFT JOIN turma t ON t.cd_turma = ta.cd_turma
      WHERE ta.cd_aluno = ? AND ta.ano = ?
      ORDER BY ta.cod ASC
      LIMIT 1
    `,
    [cdAluno, ano]
  );

  return rows[0] || null;
}

function buildConflictMessage(existing) {
  const turmaParts = [existing.numero, existing.serie, existing.curso, existing.turno]
    .filter((value) => value !== null && typeof value !== 'undefined' && String(value).trim() !== '');
  const turmaLabel = turmaParts.length ? turmaParts.join(' - ') : `código ${existing.cd_turma}`;
  return `O aluno já está vinculado à turma ${turmaLabel} no ano ${existing.ano}.`;
}

module.exports = {
  list: async (req, res) => {
    res.render('turma_ano/index', { turma_ano: [], user: req.session.user });
  },
  
  // Endpoints de API para comboboxes e busca
  getAnos: async (req, res) => {
    try {
      const [rows] = await pool.query('SELECT DISTINCT `ano` FROM `conf_boletim` ORDER BY `ano` DESC');
      const anos = rows.map(r => r.ano);
      res.json(anos);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  getTurmas: async (req, res) => {
    try {
      const { ano } = req.query;
      if (!ano) {
        return res.json([]);
      }

      // turma não é vinculada a um ano específico, então lista todas as turmas cadastradas
      const [rows] = await pool.query(`
        SELECT t.cd_turma, t.numero, t.serie, t.curso, t.turno
        FROM turma t
        ORDER BY t.numero ASC
      `);

      const turmas = rows.map(r => ({
        cd_turma: r.cd_turma,
        label: `${r.numero} - ${r.serie} - ${r.curso} - ${r.turno}`
      }));

      res.json(turmas);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  buscar: async (req, res) => {
    try {
      let { ano, cd_turma } = req.query;
      if (!ano || !cd_turma) {
        return res.json([]);
      }

      // Converte para números para garantir compatibilidade
      ano = parseInt(ano);
      cd_turma = parseInt(cd_turma);

      const [rows] = await pool.query(`
        SELECT 
          ta.cod,
          ta.cd_aluno,
          ta.cd_turma,
          ta.ano,
          ta.nr_diario,
          COALESCE(u.nome, ta.cd_aluno) as aluno_nome,
          COALESCE(u.foto, '') as foto,
          t.numero,
          t.serie,
          t.curso,
          t.turno
        FROM turma_ano ta
        INNER JOIN turma t ON ta.cd_turma = t.cd_turma
        LEFT JOIN usuario u ON ta.cd_aluno = u.cod
        WHERE ta.ano = ? AND ta.cd_turma = ?
        ORDER BY CAST(ta.nr_diario AS UNSIGNED) ASC, u.nome ASC, ta.cd_aluno ASC
      `, [ano, cd_turma]);

      res.json(rows);
    } catch (err) {
      console.error('Erro em turma_ano/buscar:', err);
      res.status(500).json({ error: err.message });
    }
  },

  buscarAlunos: async (req, res) => {
    try {
      const { q } = req.query;
      if (!q || q.trim().length < 2) return res.json([]);
      const [rows] = await pool.query(
        'SELECT `cod`, `nome`, `foto` FROM `usuario` WHERE `nome` LIKE ? ORDER BY `nome` ASC LIMIT 20',
        [`%${q.trim()}%`]
      );
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  verificarDuplicata: async (req, res) => {
    try {
      let { cd_aluno, ano } = req.query;
      if (!cd_aluno || !ano) return res.json({ exists: false });

      cd_aluno = parseInt(cd_aluno, 10);
      ano = parseInt(ano, 10);

      const existing = await findExistingEnrollment(cd_aluno, ano);
      if (!existing) return res.json({ exists: false });

      res.json({
        exists: true,
        conflict: {
          cod: existing.cod,
          cd_turma: existing.cd_turma,
          ano: existing.ano,
          numero: existing.numero,
          serie: existing.serie,
          curso: existing.curso,
          turno: existing.turno,
          message: buildConflictMessage(existing)
        }
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  newForm: (req, res) => {
    res.render('turma_ano/form', { item: {}, user: req.session.user });
  },

  create: async (req, res) => {
    try {
      const cdTurma = parseInt(req.body['cd_turma'], 10);
      const cdAluno = parseInt(req.body['cd_aluno'], 10);
      const ano = parseInt(req.body['ano'], 10);
      const nrDiarioRaw = req.body['nr_diario'];
      const nrDiario = (nrDiarioRaw === undefined || nrDiarioRaw === null || String(nrDiarioRaw).trim() === '') ? 0 : nrDiarioRaw;

      const existing = await findExistingEnrollment(cdAluno, ano);
      if (existing) {
        const message = buildConflictMessage(existing);
        if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
          return res.status(409).json({ error: message, conflict: existing });
        }
        return res.status(409).send(message);
      }

      await pool.query(
        'INSERT INTO `turma_ano` (`cd_turma`, `cd_aluno`, `ano`, `nr_diario`) VALUES (?, ?, ?, ?)',
        [cdTurma, cdAluno, ano, nrDiario]
      );
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ ok: true });
      }
      res.redirect('/turma_ano');
    } catch (err) {
      if (err && err.code === 'ER_DUP_ENTRY') {
        const message = 'O aluno já possui matrícula em uma turma neste ano.';
        if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
          return res.status(409).json({ error: message });
        }
        return res.status(409).send(message);
      }
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(500).json({ error: err.message });
      }
      res.status(500).json({ error: err.message });
    }
  },

  view: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('turma_ano/view', { item: rows[0], user: req.session.user });
  },

  editForm: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('turma_ano/form', { item: rows[0], user: req.session.user });
  },

  update: async (req, res) => {
    try {
      const vals = [req.body['nr_diario'], req.params.id];
      await pool.query('UPDATE `turma_ano` SET `nr_diario` = ? WHERE `cod` = ?', vals);
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ ok: true });
      }
      res.redirect('/turma_ano');
    } catch (err) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(500).json({ error: err.message });
      }
      res.status(500).json({ error: err.message });
    }
  },

  remove: async (req, res) => {
    try {
      await pool.query('DELETE FROM `turma_ano` WHERE `cod` = ?', [req.params.id]);
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ ok: true });
      }
      res.redirect('/turma_ano');
    } catch (err) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(500).json({ error: err.message });
      }
      res.status(500).json({ error: err.message });
    }
  }
};
