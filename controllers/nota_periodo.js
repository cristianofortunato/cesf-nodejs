const pool = require('../config/db');

let schemaReadyPromise = null;

function formatDateInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function countBusinessDays(startValue, endValue) {
  if (!startValue || !endValue) return null;

  const start = new Date(`${startValue}T00:00:00`);
  const end = new Date(`${endValue}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;

  let current = new Date(start);
  let total = 0;
  while (current <= end) {
    const day = current.getDay();
    if (day >= 1 && day <= 5) total += 1;
    current.setDate(current.getDate() + 1);
  }

  return total;
}

async function ensureNotaPeriodoSchema() {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const [columns] = await pool.query(
        `
        SELECT COLUMN_NAME
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'nota_periodo'
        `
      );

      const hasAno = columns.some(column => column.COLUMN_NAME === 'ano');
      if (!hasAno) {
        await pool.query('ALTER TABLE nota_periodo ADD COLUMN ano INT NULL AFTER cd_nota_periodo');
      }
    })().catch(error => {
      schemaReadyPromise = null;
      throw error;
    });
  }

  return schemaReadyPromise;
}

async function loadPageData(anoSelecionado) {
  const [anosRows] = await pool.query(
    'SELECT DISTINCT ano FROM conf_boletim WHERE ano IS NOT NULL ORDER BY ano DESC'
  );
  const anos = anosRows.map(row => Number(row.ano)).filter(Number.isFinite);
  const anoAtual = anoSelecionado || anos[0] || null;

  let configs = [];
  let periodos = [];

  if (anoAtual) {
    const [configRows] = await pool.query(
      `
      SELECT cb.cod_controle_nota, b.descricao, b.ordem
      FROM conf_boletim cb
      INNER JOIN Bimestre b ON b.cod = cb.cod_controle_nota
      WHERE cb.ano = ?
      ORDER BY b.ordem, b.cod
      `,
      [anoAtual]
    );

    const [savedRows] = await pool.query(
      `
      SELECT cd_nota_periodo, ano, flg_bi, dt_inicio, dt_termino
      FROM nota_periodo
      WHERE ano = ?
      ORDER BY flg_bi, cd_nota_periodo
      `,
      [anoAtual]
    );

    const savedMap = new Map(savedRows.map(row => [Number(row.flg_bi), row]));

    configs = configRows.map(row => ({
      flg_bi: Number(row.cod_controle_nota),
      descricao: row.descricao || `Período ${row.cod_controle_nota}`,
      ordem: row.ordem
    }));

    periodos = configs.map(config => {
      const saved = savedMap.get(config.flg_bi) || null;
      const dtInicio = formatDateInput(saved && saved.dt_inicio);
      const dtTermino = formatDateInput(saved && saved.dt_termino);
      return {
        cd_nota_periodo: saved ? Number(saved.cd_nota_periodo) : null,
        ano: anoAtual,
        flg_bi: config.flg_bi,
        descricao: config.descricao,
        dt_inicio: dtInicio,
        dt_termino: dtTermino,
        dias_uteis: countBusinessDays(dtInicio, dtTermino)
      };
    });
  }

  return {
    anos,
    anoSelecionado: anoAtual,
    periodos
  };
}

module.exports = {
  list: async (req, res) => {
    await ensureNotaPeriodoSchema();

    const anoQuery = Number(req.query.ano);
    const pageData = await loadPageData(Number.isFinite(anoQuery) ? anoQuery : null);

    res.render('nota_periodo/index', {
      anos: pageData.anos,
      anoSelecionado: pageData.anoSelecionado,
      periodos: pageData.periodos,
      user: req.session.user
    });
  },

  saveBatch: async (req, res) => {
    try {
      await ensureNotaPeriodoSchema();

      const wantsJson = req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'));

      const ano = Number(req.body.ano);
      if (!Number.isFinite(ano)) {
        const message = 'Ano inválido para salvar períodos.';
        if (wantsJson) return res.status(400).json({ success: false, message });
        return res.status(400).send(message);
      }

      const idsRaw = req.body.cd_nota_periodo || [];
      const flagsRaw = req.body.flg_bi || [];
      const startsRaw = req.body.dt_inicio || [];
      const endsRaw = req.body.dt_termino || [];

      const ids = Array.isArray(idsRaw) ? idsRaw : [idsRaw];
      const flags = Array.isArray(flagsRaw) ? flagsRaw : [flagsRaw];
      const starts = Array.isArray(startsRaw) ? startsRaw : [startsRaw];
      const ends = Array.isArray(endsRaw) ? endsRaw : [endsRaw];

      for (let i = 0; i < flags.length; i += 1) {
        const dtInicio = String(starts[i] || '').trim();
        const dtTermino = String(ends[i] || '').trim();

        if ((dtInicio && !dtTermino) || (!dtInicio && dtTermino)) {
          const message = 'Preencha início e fim para cada período selecionado.';
          if (wantsJson) return res.status(400).json({ success: false, message });
          return res.status(400).send(message);
        }

        if (dtInicio && dtTermino && countBusinessDays(dtInicio, dtTermino) === null) {
          const message = 'Existe período com intervalo de datas inválido.';
          if (wantsJson) return res.status(400).json({ success: false, message });
          return res.status(400).send(message);
        }
      }

      const conn = await pool.getConnection();
      await conn.beginTransaction();

      try {
        const [maxRows] = await conn.query('SELECT COALESCE(MAX(cd_nota_periodo), 0) AS maxId FROM nota_periodo');
        let nextId = Number(maxRows[0] && maxRows[0].maxId ? maxRows[0].maxId : 0);

        for (let i = 0; i < flags.length; i += 1) {
          const flgBi = Number(flags[i]);
          if (!Number.isFinite(flgBi)) continue;

          const id = Number(ids[i]);
          const dtInicio = String(starts[i] || '').trim();
          const dtTermino = String(ends[i] || '').trim();
          const hasDates = Boolean(dtInicio || dtTermino);

          if (!hasDates && !(Number.isFinite(id) && id > 0)) continue;

          const values = [
            dtInicio ? `${dtInicio} 00:00:00` : null,
            dtTermino ? `${dtTermino} 00:00:00` : null,
            ano,
            flgBi
          ];

          if (Number.isFinite(id) && id > 0) {
            await conn.query(
              'UPDATE nota_periodo SET dt_inicio = ?, dt_termino = ?, ano = ?, flg_bi = ? WHERE cd_nota_periodo = ?',
              [...values, id]
            );
            continue;
          }

          nextId += 1;
          await conn.query(
            'INSERT INTO nota_periodo (cd_nota_periodo, ano, flg_bi, dt_inicio, dt_termino) VALUES (?, ?, ?, ?, ?)',
            [nextId, ano, flgBi, dtInicio ? `${dtInicio} 00:00:00` : null, dtTermino ? `${dtTermino} 00:00:00` : null]
          );
        }

        await conn.commit();
      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }

      if (wantsJson) {
        return res.json({ success: true, message: 'Períodos salvos com sucesso.' });
      }

      return res.redirect(`/nota_periodo?ano=${ano}`);
    } catch (error) {
      const message = error && error.message ? error.message : 'Erro ao salvar períodos.';
      console.error('Erro ao salvar períodos:', message);
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(400).json({ success: false, message });
      }
      return res.status(400).send(message);
    }
  },

  newForm: (req, res) => res.redirect('/nota_periodo'),
  create: (req, res) => res.redirect('/nota_periodo'),
  view: (req, res) => res.redirect('/nota_periodo'),
  editForm: (req, res) => res.redirect('/nota_periodo'),
  update: (req, res) => res.redirect('/nota_periodo'),
  remove: (req, res) => res.redirect('/nota_periodo')
};
