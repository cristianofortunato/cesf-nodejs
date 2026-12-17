const pool = require('../config/db');
const queries = require('../generated/queries/nota');

module.exports = {
  list: async (req, res) => {
    let turmaSelecionada = (req.query.cd_turma && String(req.query.cd_turma).trim())
      ? String(req.query.cd_turma).trim()
      : '';
    let materiaSelecionada = (req.query.cd_materia && String(req.query.cd_materia).trim())
      ? String(req.query.cd_materia).trim()
      : '';
    let bimestreSelecionado = (req.query.flg_bi && String(req.query.flg_bi).trim())
      ? String(req.query.flg_bi).trim()
      : '';
    const anoSelecionado = (req.query.ano_nota && String(req.query.ano_nota).trim())
      ? String(req.query.ano_nota).trim()
      : '';

    const [anosRows] = await pool.query(
      'SELECT DISTINCT ano FROM conf_boletim WHERE ano IS NOT NULL ORDER BY ano DESC'
    );
    const anos = anosRows.map(r => r.ano);

    let bimestres = [];
    let turmas = [];
    let materias = [];

    if (anoSelecionado) {
      const [bimestresRows] = await pool.query(
        `
        SELECT b.cod, b.descricao, MIN(b.ordem) AS ordem
        FROM conf_boletim cb
        INNER JOIN Bimestre b ON b.cod = cb.cod_controle_nota
        WHERE cb.ano = ?
        GROUP BY b.cod, b.descricao
        ORDER BY ordem, b.cod
        `,
        [anoSelecionado]
      );
      bimestres = bimestresRows;

      // Se o bimestre selecionado não existir para o ano, zera seleção e dependentes.
      if (bimestreSelecionado && !bimestres.some(b => String(b.cod) === bimestreSelecionado)) {
        bimestreSelecionado = '';
        turmaSelecionada = '';
        materiaSelecionada = '';
      }
    } else {
      // Sem ano: limpa todos os filtros dependentes.
      bimestreSelecionado = '';
      turmaSelecionada = '';
      materiaSelecionada = '';
    }

    if (anoSelecionado && bimestreSelecionado) {
      const [turmasRows] = await pool.query(
        `
        SELECT
          t.cd_turma,
          CONCAT(t.numero, ' - ', t.serie, ' - ', t.curso) AS descricao,
          MIN(t.numero) AS numero,
          MIN(t.serie) AS serie
        FROM turma_ano ta
        INNER JOIN turma t ON t.cd_turma = ta.cd_turma
        WHERE ta.ano = ?
        GROUP BY t.cd_turma, descricao
        ORDER BY numero, serie
        `,
        [anoSelecionado]
      );
      turmas = turmasRows;

      if (turmaSelecionada && !turmas.some(t => String(t.cd_turma) === turmaSelecionada)) {
        turmaSelecionada = '';
        materiaSelecionada = '';
      }
    } else {
      turmaSelecionada = '';
      materiaSelecionada = '';
    }

    if (anoSelecionado && bimestreSelecionado && turmaSelecionada) {
      const [materiasRows] = await pool.query(
        `
        SELECT DISTINCT m.cd_materia, m.dsc_materia
        FROM materia_turma mt
        INNER JOIN materia m ON m.cd_materia = mt.cod_materia
        WHERE mt.ano = ? AND mt.cd_turma = ?
        ORDER BY m.dsc_materia
        `,
        [anoSelecionado, turmaSelecionada]
      );
      materias = materiasRows;

      if (materiaSelecionada && !materias.some(m => String(m.cd_materia) === materiaSelecionada)) {
        materiaSelecionada = '';
      }
    } else {
      materiaSelecionada = '';
    }

    const todosFiltrosSelecionados = Boolean(
      turmaSelecionada && materiaSelecionada && bimestreSelecionado && anoSelecionado
    );

    let rows = [];
    if (todosFiltrosSelecionados) {
      const [filteredRows] = await pool.query(
        `
        SELECT
          n.cd_nota,
          ta.cd_aluno,
          ta.cd_turma,
          ? AS cd_materia,
          n.nota,
          n.falta,
          ? AS flg_bi,
          n.flg_aprovada,
          ta.ano AS ano_nota,
          u.nome AS nome_aluno,
          u.foto AS foto_aluno,
          ta.nr_diario AS numero_diario,
          CONCAT(t.numero, ' - ', t.serie, ' - ', t.curso) AS nome_turma,
          m.dsc_materia AS nome_materia,
          b.descricao AS descricao_bimestre
        FROM turma_ano ta
        INNER JOIN usuario u ON u.cod = ta.cd_aluno
        LEFT JOIN nota n ON n.cd_aluno = ta.cd_aluno AND n.cd_turma = ta.cd_turma AND n.ano_nota = ta.ano AND n.cd_materia = ? AND n.flg_bi = ?
        LEFT JOIN turma t ON t.cd_turma = ta.cd_turma
        LEFT JOIN materia m ON m.cd_materia = ?
        LEFT JOIN Bimestre b ON b.cod = ?
        WHERE ta.cd_turma = ? AND ta.ano = ?
        ORDER BY ta.nr_diario ASC, u.nome ASC
        LIMIT 200
        `,
        [
          materiaSelecionada,
          bimestreSelecionado,
          materiaSelecionada,
          bimestreSelecionado,
          materiaSelecionada,
          bimestreSelecionado,
          turmaSelecionada,
          anoSelecionado
        ]
      );
      rows = filteredRows;
    }

    res.render('nota/index', {
      nota: rows,
      turmas,
      materias,
      bimestres,
      anos,
      turmaSelecionada,
      materiaSelecionada,
      bimestreSelecionado,
      anoSelecionado,
      todosFiltrosSelecionados,
      user: req.session.user
    });
  },
  saveBatch: async (req, res) => {
    try {
      const wantsJson = req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'));
      const idsRaw = req.body.cd_nota || [];
      const alunosRaw = req.body.cd_aluno || [];
      const notasRaw = req.body.nota || [];
      const faltasRaw = req.body.falta || [];
      const aprovadasRaw = req.body.flg_aprovada || [];

      const cdTurma = String(req.body.cd_turma || '').trim();
      const cdMateria = String(req.body.cd_materia || '').trim();
      const flgBi = String(req.body.flg_bi || '').trim();
      const anoNota = String(req.body.ano_nota || '').trim();

      const ids = Array.isArray(idsRaw) ? idsRaw : [idsRaw];
      const alunos = Array.isArray(alunosRaw) ? alunosRaw : [alunosRaw];
      const notas = Array.isArray(notasRaw) ? notasRaw : [notasRaw];
      const faltas = Array.isArray(faltasRaw) ? faltasRaw : [faltasRaw];
      const aprovadas = Array.isArray(aprovadasRaw) ? aprovadasRaw : [aprovadasRaw];

      if (!alunos.length) {
        if (wantsJson) return res.json({ success: true, message: 'Nenhuma nota para salvar.' });
        return res.redirect('/nota');
      }

      if (!cdTurma || !cdMateria || !flgBi || !anoNota) {
        const message = 'Filtros obrigatórios ausentes para salvar em lote.';
        if (wantsJson) return res.status(400).json({ success: false, message });
        return res.status(400).send(message);
      }

      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        const [maxRows] = await conn.query('SELECT COALESCE(MAX(cd_nota), 0) AS maxId FROM nota');
        let nextId = Number(maxRows[0] && maxRows[0].maxId ? maxRows[0].maxId : 0);

        for (let i = 0; i < alunos.length; i += 1) {
          const idText = String(ids[i] ?? '').trim();
          const id = Number(idText);
          const alunoId = Number(alunos[i]);
          if (Number.isNaN(alunoId)) continue;

          const notaText = String(notas[i] ?? '').trim().replace(',', '.');
          const faltaText = String(faltas[i] ?? '').trim();
          const hasExistingRecord = !Number.isNaN(id) && id > 0;
          const hasNotaValue = notaText !== '';
          const hasFaltaValue = faltaText !== '';

          let notaNum = null;
          if (hasNotaValue) {
            notaNum = Number(notaText);
            if (Number.isNaN(notaNum)) notaNum = 0;
            if (notaNum < 0) notaNum = 0;
            if (notaNum > 10) notaNum = 10;
            notaNum = Math.round(notaNum * 10) / 10;
          }

          let faltaNum = parseInt(faltaText.replace(/[^0-9]/g, ''), 10);
          if (Number.isNaN(faltaNum)) faltaNum = 0;
          if (faltaNum < 0) faltaNum = 0;
          if (faltaNum > 999) faltaNum = 999;

          const aprovadaNum = Number(aprovadas[i]) === 1 ? 1 : 0;

          if (!hasExistingRecord && !hasNotaValue && !hasFaltaValue && aprovadaNum === 1) {
            continue;
          }

          if (hasExistingRecord) {
            await conn.query(
              'UPDATE nota SET nota = ?, falta = ?, flg_aprovada = ? WHERE cd_nota = ?',
              [notaNum, faltaNum, aprovadaNum, id]
            );
          } else {
            nextId += 1;
            await conn.query(
              'INSERT INTO nota (cd_nota, cd_aluno, cd_turma, cd_materia, nota, falta, flg_bi, flg_aprovada, ano_nota) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [nextId, alunoId, cdTurma, cdMateria, notaNum, faltaNum, flgBi, aprovadaNum, anoNota]
            );
          }
        }

        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      const params = new URLSearchParams();
      if (req.body.ano_nota) params.set('ano_nota', String(req.body.ano_nota));
      if (req.body.flg_bi) params.set('flg_bi', String(req.body.flg_bi));
      if (req.body.cd_turma) params.set('cd_turma', String(req.body.cd_turma));
      if (req.body.cd_materia) params.set('cd_materia', String(req.body.cd_materia));

      if (wantsJson) {
        return res.json({ success: true, message: 'Notas salvas com sucesso.' });
      }

      const queryString = params.toString();
      return res.redirect(queryString ? `/nota?${queryString}` : '/nota');
    } catch (error) {
      console.error('Erro ao salvar notas em lote:', error.message);
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(400).json({
          success: false,
          message: error && error.message ? error.message : 'Erro ao salvar notas em lote.'
        });
      }
      return res.status(400).send(error && error.message ? error.message : 'Erro ao salvar notas em lote.');
    }
  },
  newForm: (req, res) => {
    res.render('nota/form', { item: {}, user: req.session.user });
  },
  create: async (req, res) => {
    // montar valores na ordem das colunas (exceto auto_increment)
    const vals = [req.body['cd_nota'], req.body['cd_aluno'], req.body['cd_turma'], req.body['cd_materia'], req.body['nota'], req.body['falta'], req.body['flg_bi'], req.body['flg_aprovada'], req.body['ano_nota']];
    await pool.query(queries.insert, vals);
    res.redirect('/nota');
  },
  view: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('nota/view', { item: rows[0], user: req.session.user });
  },
  editForm: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('nota/form', { item: rows[0], user: req.session.user });
  },
  update: async (req, res) => {
    const vals = [req.body['cd_nota'], req.body['cd_aluno'], req.body['cd_turma'], req.body['cd_materia'], req.body['nota'], req.body['falta'], req.body['flg_bi'], req.body['flg_aprovada'], req.body['ano_nota'] , req.params.id];
    await pool.query(queries.update, vals);
    res.redirect('/nota');
  },
  remove: async (req, res) => {
    await pool.query(queries.delete, [req.params.id]);
    res.redirect('/nota');
  }
};
