const pool = require('../config/db');

function toInt(value, fallback = null) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toMoney(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : fallback;
}

function normalizePercent(value, fieldLabel) {
  const parsed = toMoney(value, 0);
  if (parsed < 0 || parsed > 100) {
    throw new Error(`${fieldLabel} deve estar entre 0 e 100.`);
  }
  return parsed;
}

function normalizeYear(value) {
  const currentYear = new Date().getFullYear();
  return toInt(value, currentYear);
}

function normalizeMonth(value) {
  const parsed = toInt(value, new Date().getMonth() + 1);
  if (!parsed || parsed < 1 || parsed > 12) return new Date().getMonth() + 1;
  return parsed;
}

function lastDayOfMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function buildDate(year, month, day) {
  const safeDay = Math.min(Math.max(day, 1), lastDayOfMonth(year, month));
  const date = new Date(Date.UTC(year, month - 1, safeDay, 12, 0, 0));
  return date.toISOString().slice(0, 10);
}

function formatMoney(value) {
  return Number(toMoney(value, 0)).toFixed(2);
}

function formatMoneyBR(value) {
  return Number(toMoney(value, 0)).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatDateBR(value) {
  if (!value) return '';
  const text = String(value).trim();
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return text;

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function formatMonthLabel(month) {
  const labels = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  return labels[month - 1] || `Mes ${month}`;
}

function formatTurmaLabel(numero, serie, fallbackId) {
  const label = [numero, serie].filter(Boolean).join(' - ');
  return label || `Turma ${fallbackId}`;
}

function getBandForDay(day, bands) {
  const sorted = [...(bands || [])].sort((a, b) => Number(a.dia_vencimento) - Number(b.dia_vencimento));
  if (!sorted.length) return null;
  const numericDay = toInt(day, 30);
  return sorted.find((item) => numericDay <= Number(item.dia_vencimento)) || sorted[sorted.length - 1];
}

function calculateChargeAmounts(charge, discountBands, paymentDate) {
  const baseAmount = toMoney(charge.valor_base, 0);
  const currentDate = paymentDate ? new Date(paymentDate) : new Date();
  const day = Number.isNaN(currentDate.getTime()) ? 30 : currentDate.getDate();
  const selectedBand = getBandForDay(day, discountBands);
  const selectedBandDay = selectedBand ? Number(selectedBand.dia_vencimento) : 30;
  const bandDiscountPercent = selectedBand ? toMoney(selectedBand.percentual_desconto, 0) : 0;
  const canApplyStudentDiscount = selectedBandDay === 5;
  const studentDiscountPercent = canApplyStudentDiscount ? toMoney(charge.desconto_percentual_aluno, 0) : 0;
  const studentDiscountValue = canApplyStudentDiscount ? toMoney(charge.desconto_valor_aluno, 0) : 0;
  const dueDateDiscountValue = Math.round((baseAmount * bandDiscountPercent) * 100) / 10000;
  const studentPercentValue = Math.round((baseAmount * studentDiscountPercent) * 100) / 10000;
  const finalAmount = Math.max(0, Math.round((baseAmount - dueDateDiscountValue - studentPercentValue - studentDiscountValue) * 100) / 100);

  return {
    baseAmount,
    selectedBandDay,
    canApplyStudentDiscount,
    bandDiscountPercent,
    studentDiscountPercent,
    studentDiscountValue,
    finalAmount
  };
}

async function ensureFinanceiroSchema() {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS financeiro_config (
      id INT NOT NULL AUTO_INCREMENT,
      ano INT NOT NULL,
      cd_turma INT NOT NULL,
      valor_base DECIMAL(10,2) NOT NULL,
      ativo TINYINT(1) NOT NULL DEFAULT 1,
      observacao TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_financeiro_config_ano_turma (ano, cd_turma)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`
  );

  await pool.query(
    `CREATE TABLE IF NOT EXISTS financeiro_config_desconto (
      id INT NOT NULL AUTO_INCREMENT,
      cd_financeiro_config INT NOT NULL,
      dia_vencimento INT NOT NULL,
      percentual_desconto DECIMAL(5,2) NOT NULL DEFAULT 0,
      ativo TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_financeiro_config_dia (cd_financeiro_config, dia_vencimento)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`
  );

  await pool.query(
    `CREATE TABLE IF NOT EXISTS financeiro_aluno (
      id INT NOT NULL AUTO_INCREMENT,
      cd_aluno INT NOT NULL,
      ano INT NOT NULL,
      desconto_percentual DECIMAL(5,2) NOT NULL DEFAULT 0,
      desconto_valor DECIMAL(10,2) NOT NULL DEFAULT 0,
      ativo TINYINT(1) NOT NULL DEFAULT 1,
      observacao TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_financeiro_aluno_ano (cd_aluno, ano)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`
  );

  await pool.query(
    `CREATE TABLE IF NOT EXISTS financeiro_cobranca (
      id INT NOT NULL AUTO_INCREMENT,
      cd_aluno INT NOT NULL,
      cd_turma INT NOT NULL,
      cd_financeiro_config INT NOT NULL,
      ano INT NOT NULL,
      mes INT NOT NULL,
      valor_base DECIMAL(10,2) NOT NULL,
      desconto_percentual_aluno DECIMAL(5,2) NOT NULL DEFAULT 0,
      desconto_valor_aluno DECIMAL(10,2) NOT NULL DEFAULT 0,
      data_vencimento DATE NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'aberta',
      data_pagamento DATE NULL,
      valor_pago DECIMAL(10,2) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_financeiro_cobranca_competencia (cd_aluno, ano, mes)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`
  );

  await pool.query(
    `CREATE TABLE IF NOT EXISTS financeiro_pagamento (
      id INT NOT NULL AUTO_INCREMENT,
      cd_financeiro_cobranca INT NOT NULL,
      data_pagamento DATE NOT NULL,
      valor_pago DECIMAL(10,2) NOT NULL,
      forma_pagamento VARCHAR(30) NOT NULL,
      observacao TEXT NULL,
      usuario_baixa INT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_financeiro_pagamento_cobranca (cd_financeiro_cobranca)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`
  );
}

async function saveConfig(payload) {
  const id = toInt(payload.id);
  const ano = normalizeYear(payload.ano);
  const cdTurma = toInt(payload.cd_turma);
  const valorBase = toMoney(payload.valor_base);
  const ativo = Number(payload.ativo) ? 1 : 0;
  const observacao = String(payload.observacao || '').trim() || null;

  if (!cdTurma) throw new Error('Informe a turma para a configuracao financeira.');
  if (valorBase <= 0) throw new Error('Informe um valor base valido para a mensalidade.');

  const bandValues = [5, 10, 15, 20, 30].map((day) => ({
    day,
    percent: normalizePercent(payload[`desconto_${day}`], `Desconto do dia ${day}`)
  }));

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    let configId = id;

    if (configId) {
      await connection.query(
        `UPDATE financeiro_config
            SET ano = ?, cd_turma = ?, valor_base = ?, ativo = ?, observacao = ?
          WHERE id = ?`,
        [ano, cdTurma, valorBase, ativo, observacao, configId]
      );
    } else {
      const [result] = await connection.query(
        `INSERT INTO financeiro_config (ano, cd_turma, valor_base, ativo, observacao)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           valor_base = VALUES(valor_base),
           ativo = VALUES(ativo),
           observacao = VALUES(observacao),
           updated_at = CURRENT_TIMESTAMP`,
        [ano, cdTurma, valorBase, ativo, observacao]
      );

      if (result.insertId) {
        configId = Number(result.insertId);
      } else {
        const [rows] = await connection.query(
          'SELECT id FROM financeiro_config WHERE ano = ? AND cd_turma = ? LIMIT 1',
          [ano, cdTurma]
        );
        configId = rows[0] ? Number(rows[0].id) : null;
      }
    }

    if (!configId) throw new Error('Nao foi possivel determinar a configuracao financeira gravada.');

    for (const band of bandValues) {
      await connection.query(
        `INSERT INTO financeiro_config_desconto (cd_financeiro_config, dia_vencimento, percentual_desconto, ativo)
         VALUES (?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE
           percentual_desconto = VALUES(percentual_desconto),
           ativo = 1,
           updated_at = CURRENT_TIMESTAMP`,
        [configId, band.day, band.percent]
      );
    }

    await connection.commit();
    return configId;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function deleteConfig(id) {
  const configId = toInt(id);
  if (!configId) throw new Error('Configuracao invalida.');

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('DELETE FROM financeiro_config_desconto WHERE cd_financeiro_config = ?', [configId]);
    await connection.query('DELETE FROM financeiro_config WHERE id = ?', [configId]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function saveAlunoOverride(payload) {
  const id = toInt(payload.id);
  const cdAluno = toInt(payload.cd_aluno);
  const ano = normalizeYear(payload.ano);
  const descontoPercentual = normalizePercent(payload.desconto_percentual, 'Desconto percentual do aluno');
  const descontoValor = toMoney(payload.desconto_valor, 0);
  const ativo = Number(payload.ativo) ? 1 : 0;
  const observacao = String(payload.observacao || '').trim() || null;

  if (!cdAluno) throw new Error('Informe o codigo do aluno para o desconto individual.');

  await pool.query(
    `INSERT INTO financeiro_aluno (id, cd_aluno, ano, desconto_percentual, desconto_valor, ativo, observacao)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       cd_aluno = VALUES(cd_aluno),
       ano = VALUES(ano),
       desconto_percentual = VALUES(desconto_percentual),
       desconto_valor = VALUES(desconto_valor),
       ativo = VALUES(ativo),
       observacao = VALUES(observacao),
       updated_at = CURRENT_TIMESTAMP`,
    [id || null, cdAluno, ano, descontoPercentual, descontoValor, ativo, observacao]
  );
}

async function deleteAlunoOverride(id) {
  const overrideId = toInt(id);
  if (!overrideId) throw new Error('Desconto individual invalido.');
  await pool.query('DELETE FROM financeiro_aluno WHERE id = ?', [overrideId]);
}

async function generateMonthlyCharges({ ano, mes, turma }) {
  const normalizedYear = normalizeYear(ano);
  const normalizedMonth = normalizeMonth(mes);
  const selectedTurma = toInt(turma);
  const dueDate = buildDate(normalizedYear, normalizedMonth, 30);

  const studentWhere = ['ta.ano = ?'];
  const studentParams = [normalizedYear];
  if (selectedTurma) {
    studentWhere.push('ta.cd_turma = ?');
    studentParams.push(selectedTurma);
  }
  // Aluno sem transferencia entra sempre; transferido so entra ate o mes/ano da transferencia (inclusive)
  studentWhere.push(`(
    u.transferido = 0
    OR u.data_transferencia IS NULL
    OR YEAR(u.data_transferencia) > ?
    OR (YEAR(u.data_transferencia) = ? AND MONTH(u.data_transferencia) >= ?)
  )`);
  studentParams.push(normalizedYear, normalizedYear, normalizedMonth);

  const [students] = await pool.query(
    `SELECT
       ta.cd_aluno,
       ta.cd_turma,
       fc.id AS cd_financeiro_config,
       fc.valor_base,
       COALESCE(fa.desconto_percentual, 0) AS desconto_percentual,
       COALESCE(fa.desconto_valor, 0) AS desconto_valor
     FROM turma_ano ta
     INNER JOIN usuario u
       ON u.cod = ta.cd_aluno
      AND u.perfildousuario = 1
     INNER JOIN financeiro_config fc
       ON fc.ano = ta.ano
      AND fc.cd_turma = ta.cd_turma
      AND fc.ativo = 1
     LEFT JOIN financeiro_aluno fa
       ON fa.cd_aluno = ta.cd_aluno
      AND fa.ano = ta.ano
      AND fa.ativo = 1
     WHERE ${studentWhere.join(' AND ')}
     ORDER BY ta.cd_turma, u.nome`,
    studentParams
  );

  let created = 0;
  let updated = 0;

  for (const item of students) {
    const [result] = await pool.query(
      `INSERT INTO financeiro_cobranca (
         cd_aluno, cd_turma, cd_financeiro_config, ano, mes, valor_base,
         desconto_percentual_aluno, desconto_valor_aluno, data_vencimento, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'aberta')
       ON DUPLICATE KEY UPDATE
         cd_turma = VALUES(cd_turma),
         cd_financeiro_config = VALUES(cd_financeiro_config),
         valor_base = VALUES(valor_base),
         desconto_percentual_aluno = VALUES(desconto_percentual_aluno),
         desconto_valor_aluno = VALUES(desconto_valor_aluno),
         data_vencimento = VALUES(data_vencimento),
         updated_at = CURRENT_TIMESTAMP`,
      [
        item.cd_aluno,
        item.cd_turma,
        item.cd_financeiro_config,
        normalizedYear,
        normalizedMonth,
        toMoney(item.valor_base),
        toMoney(item.desconto_percentual),
        toMoney(item.desconto_valor),
        dueDate
      ]
    );

    if (Number(result.affectedRows) === 1) created += 1;
    if (Number(result.affectedRows) === 2) updated += 1;
  }

  // Remove lancamentos ainda nao baixados de alunos transferidos antes do mes cobrado
  const removeParams = [normalizedYear, normalizedMonth, normalizedYear, normalizedYear, normalizedMonth];
  let removeSql = `
    DELETE fcob FROM financeiro_cobranca fcob
    INNER JOIN usuario u ON u.cod = fcob.cd_aluno
    WHERE fcob.ano = ?
      AND fcob.mes = ?
      AND fcob.status <> 'paga'
      AND u.transferido = 1
      AND u.data_transferencia IS NOT NULL
      AND (
        YEAR(u.data_transferencia) < ?
        OR (YEAR(u.data_transferencia) = ? AND MONTH(u.data_transferencia) < ?)
      )`;
  if (selectedTurma) {
    removeSql += ' AND fcob.cd_turma = ?';
    removeParams.push(selectedTurma);
  }
  const [removeResult] = await pool.query(removeSql, removeParams);
  const removed = Number(removeResult.affectedRows) || 0;

  return {
    ano: normalizedYear,
    mes: normalizedMonth,
    removed,
    created,
    updated,
    total: students.length
  };
}

async function registerPayment(cobrancaId, payload, userId) {
  const chargeId = toInt(cobrancaId);
  if (!chargeId) throw new Error('Cobranca invalida.');

  const [[charge]] = await pool.query('SELECT * FROM financeiro_cobranca WHERE id = ? LIMIT 1', [chargeId]);
  if (!charge) throw new Error('Cobranca nao encontrada.');
  if (String(charge.status).toLowerCase() === 'paga') throw new Error('Esta cobranca ja foi quitada.');

  const [bands] = await pool.query(
    'SELECT dia_vencimento, percentual_desconto FROM financeiro_config_desconto WHERE cd_financeiro_config = ? AND ativo = 1 ORDER BY dia_vencimento',
    [charge.cd_financeiro_config]
  );

  const paymentDate = String(payload.data_pagamento || '').trim() || new Date().toISOString().slice(0, 10);
  const amounts = calculateChargeAmounts(charge, bands, paymentDate);
  const amountPaid = toMoney(payload.valor_pago, amounts.finalAmount);
  const paymentMethod = String(payload.forma_pagamento || '').trim() || 'manual';
  const note = String(payload.observacao || '').trim() || null;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(
      `INSERT INTO financeiro_pagamento (cd_financeiro_cobranca, data_pagamento, valor_pago, forma_pagamento, observacao, usuario_baixa)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [chargeId, paymentDate, amountPaid, paymentMethod, note, toInt(userId)]
    );
    await connection.query(
      `UPDATE financeiro_cobranca
          SET status = 'paga', data_pagamento = ?, valor_pago = ?
        WHERE id = ?`,
      [paymentDate, amountPaid, chargeId]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function removePayment(cobrancaId) {
  const chargeId = toInt(cobrancaId);
  if (!chargeId) throw new Error('Cobranca invalida.');

  const [[charge]] = await pool.query('SELECT id, status FROM financeiro_cobranca WHERE id = ? LIMIT 1', [chargeId]);
  if (!charge) throw new Error('Cobranca nao encontrada.');

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('DELETE FROM financeiro_pagamento WHERE cd_financeiro_cobranca = ?', [chargeId]);
    await connection.query(
      `UPDATE financeiro_cobranca
          SET status = 'aberta',
              data_pagamento = NULL,
              valor_pago = NULL,
              updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`,
      [chargeId]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getDashboardData({ ano, mes, status, aluno, turma }) {
  const selectedYear = normalizeYear(ano);
  const selectedMonth = normalizeMonth(mes);
  const selectedStatus = String(status || '').trim();
  const studentFilter = String(aluno || '').trim();
  const selectedTurma = toInt(turma);
  const expectedDateDay5 = buildDate(selectedYear, selectedMonth, 5);
  const expectedStudentsWhere = ['ta.ano = ?', 'u.perfildousuario = 1'];
  const expectedStudentsParams = [selectedYear];
  if (selectedTurma) {
    expectedStudentsWhere.push('ta.cd_turma = ?');
    expectedStudentsParams.push(selectedTurma);
  }

  const [yearRows] = await pool.query(
    `SELECT DISTINCT ano FROM (
       SELECT ano FROM turma_ano WHERE ano IS NOT NULL
       UNION
       SELECT ano FROM financeiro_config WHERE ano IS NOT NULL
       UNION
       SELECT ano FROM financeiro_cobranca WHERE ano IS NOT NULL
     ) anos
     ORDER BY ano DESC`
  );

  const years = yearRows.map((row) => Number(row.ano)).filter(Number.isFinite);
  if (!years.includes(selectedYear)) years.unshift(selectedYear);

  const [turmas] = await pool.query(
    `SELECT cd_turma, CONCAT_WS(' - ', numero, serie) AS label
     FROM turma
     ORDER BY serie, numero, curso`
  );

  const configWhere = ['fc.ano = ?'];
  const configParams = [selectedYear];
  if (selectedTurma) {
    configWhere.push('fc.cd_turma = ?');
    configParams.push(selectedTurma);
  }

  const [configRows] = await pool.query(
    `SELECT
       fc.id,
       fc.ano,
       fc.cd_turma,
       fc.valor_base,
       fc.ativo,
       fc.observacao,
       t.numero,
       t.serie,
       t.curso
     FROM financeiro_config fc
     LEFT JOIN turma t ON t.cd_turma = fc.cd_turma
      WHERE ${configWhere.join(' AND ')}
     ORDER BY fc.ano DESC, t.serie, t.numero, t.curso`
         ,
         configParams
  );

  const [discountRows] = await pool.query(
    `SELECT cd_financeiro_config, dia_vencimento, percentual_desconto
     FROM financeiro_config_desconto
     WHERE ativo = 1
     ORDER BY cd_financeiro_config, dia_vencimento`
  );

  const discountsByConfig = new Map();
  for (const row of discountRows) {
    const key = Number(row.cd_financeiro_config);
    if (!discountsByConfig.has(key)) discountsByConfig.set(key, []);
    discountsByConfig.get(key).push(row);
  }

  const configs = configRows.map((row) => {
    const configId = Number(row.id);
    const discounts = discountsByConfig.get(configId) || [];
    const discountMap = { 5: 0, 10: 0, 15: 0, 20: 0, 30: 0 };
    discounts.forEach((item) => {
      discountMap[Number(item.dia_vencimento)] = toMoney(item.percentual_desconto, 0);
    });
    return {
      ...row,
      turma_label: formatTurmaLabel(row.numero, row.serie, row.cd_turma),
      discountMap
    };
  });

  const overrideWhere = ['fa.ano = ?'];
  const overrideParams = [selectedYear];
  const overrideJoin = selectedTurma
    ? 'INNER JOIN turma_ano ta ON ta.cd_aluno = fa.cd_aluno AND ta.ano = fa.ano AND ta.cd_turma = ?'
    : '';
  if (selectedTurma) {
    overrideParams.unshift(selectedTurma);
  }

  const [overrideRows] = await pool.query(
    `SELECT
       DISTINCT
       fa.id,
       fa.cd_aluno,
       fa.ano,
       fa.desconto_percentual,
       fa.desconto_valor,
       fa.ativo,
       fa.observacao,
       u.nome AS aluno_nome
     FROM financeiro_aluno fa
     ${overrideJoin}
     LEFT JOIN usuario u ON u.cod = fa.cd_aluno
      WHERE ${overrideWhere.join(' AND ')}
     ORDER BY fa.ano DESC, u.nome, fa.cd_aluno`
     ,
     overrideParams
  );

  const where = ['fc.ano = ?', 'fc.mes = ?'];
  const params = [selectedYear, selectedMonth];
  if (selectedTurma) {
    where.push('fc.cd_turma = ?');
    params.push(selectedTurma);
  }
  if (selectedStatus) {
    where.push('fc.status = ?');
    params.push(selectedStatus);
  }
  if (studentFilter) {
    where.push('(u.nome LIKE ? OR CAST(fc.cd_aluno AS CHAR) LIKE ?)');
    params.push(`%${studentFilter}%`, `%${studentFilter}%`);
  }

  const [chargeRows] = await pool.query(
    `SELECT
       fc.*,
       u.nome AS aluno_nome,
       t.numero,
       t.serie,
       t.curso,
       fp.forma_pagamento,
       fp.observacao AS observacao_pagamento
     FROM financeiro_cobranca fc
     LEFT JOIN usuario u ON u.cod = fc.cd_aluno
     LEFT JOIN turma t ON t.cd_turma = fc.cd_turma
     LEFT JOIN financeiro_pagamento fp ON fp.cd_financeiro_cobranca = fc.id
     WHERE ${where.join(' AND ')}
     ORDER BY u.nome, fc.cd_aluno
     LIMIT 500`,
    params
  );

  const [expectedStudentRows] = await pool.query(
    `SELECT DISTINCT
       ta.cd_aluno,
       u.nome AS aluno_nome,
       ta.cd_turma
     FROM turma_ano ta
     INNER JOIN usuario u ON u.cod = ta.cd_aluno
     WHERE ${expectedStudentsWhere.join(' AND ')}
     ORDER BY u.nome ASC, ta.cd_aluno ASC`,
    expectedStudentsParams
  );

  const chargedStudentsWhere = ['ano = ?', 'mes = ?'];
  const chargedStudentsParams = [selectedYear, selectedMonth];
  if (selectedTurma) {
    chargedStudentsWhere.push('cd_turma = ?');
    chargedStudentsParams.push(selectedTurma);
  }

  const [chargedStudentRows] = await pool.query(
    `SELECT DISTINCT cd_aluno
     FROM financeiro_cobranca
     WHERE ${chargedStudentsWhere.join(' AND ')}`,
    chargedStudentsParams
  );

  const chargedStudentIds = new Set(
    chargedStudentRows.map((row) => Number(row.cd_aluno)).filter(Number.isFinite)
  );

  const missingStudents = expectedStudentRows
    .filter((row) => !chargedStudentIds.has(Number(row.cd_aluno)))
    .map((row) => ({
      cd_aluno: Number(row.cd_aluno),
      aluno_nome: row.aluno_nome || `Aluno ${row.cd_aluno}`
    }));

  const charges = chargeRows.map((row) => {
    const amounts = calculateChargeAmounts(row, discountsByConfig.get(Number(row.cd_financeiro_config)) || [], new Date());
    const expectedDay5Amounts = calculateChargeAmounts(row, discountsByConfig.get(Number(row.cd_financeiro_config)) || [], expectedDateDay5);
    return {
      ...row,
      turma_label: formatTurmaLabel(row.numero, row.serie, row.cd_turma),
      valor_base_formatado: formatMoney(row.valor_base),
      valor_hoje_formatado: formatMoney(amounts.finalAmount),
      valor_esperado_dia_5: expectedDay5Amounts.finalAmount,
      valor_esperado_dia_5_formatado: formatMoney(expectedDay5Amounts.finalAmount),
      faixa_hoje: amounts.selectedBandDay,
      desconto_hoje: amounts.bandDiscountPercent,
      desconto_aluno_percentual: formatMoney(row.desconto_percentual_aluno),
      desconto_aluno_valor: formatMoney(row.desconto_valor_aluno),
      valor_pago_formatado: row.valor_pago !== null && row.valor_pago !== undefined ? formatMoney(row.valor_pago) : '',
      data_vencimento_formatada: formatDateBR(row.data_vencimento),
      data_pagamento_formatada: formatDateBR(row.data_pagamento)
    };
  });

  const summary = charges.reduce((acc, row) => {
    acc.total += 1;
    acc.valor_total_esperado_dia_5 += toMoney(row.valor_esperado_dia_5, 0);

    if (String(row.status).toLowerCase() === 'paga') {
      acc.pagas += 1;
      acc.valor_total_pago += toMoney(row.valor_pago, 0);
    } else {
      acc.abertas += 1;
      acc.valor_total_abertas_dia_5 += toMoney(row.valor_esperado_dia_5, 0);
    }

    return acc;
  }, {
    total: 0,
    pagas: 0,
    abertas: 0,
    valor_total_esperado_dia_5: 0,
    valor_total_abertas_dia_5: 0,
    valor_total_pago: 0
  });

  summary.valor_total_esperado_dia_5 = formatMoneyBR(summary.valor_total_esperado_dia_5);
  summary.valor_total_abertas_dia_5 = formatMoneyBR(summary.valor_total_abertas_dia_5);
  summary.valor_total_pago = formatMoneyBR(summary.valor_total_pago);
  summary.total_esperado_alunos = expectedStudentRows.length;
  summary.total_faltantes = missingStudents.length;

  return {
    selectedYear,
    selectedMonth,
    selectedStatus,
    selectedTurma,
    studentFilter,
    years: Array.from(new Set(years)).sort((a, b) => b - a),
    months: Array.from({ length: 12 }, (_, index) => ({
      value: index + 1,
      label: formatMonthLabel(index + 1)
    })),
    turmas,
    configs,
    overrides: overrideRows,
    charges,
    summary,
    missingStudents
  };
}

module.exports = {
  ensureFinanceiroSchema,
  saveConfig,
  deleteConfig,
  saveAlunoOverride,
  deleteAlunoOverride,
  generateMonthlyCharges,
  registerPayment,
  removePayment,
  getDashboardData
};