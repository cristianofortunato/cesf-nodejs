const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

const SIGNATURES_DIR = path.resolve(__dirname, '../storage/private/assinaturas');

function readPrivateSignature(filename) {
  const filePath = path.join(SIGNATURES_DIR, filename);
  if (!fs.existsSync(filePath)) return '';

  const extension = path.extname(filename).toLowerCase();
  const mimeTypes = {
    '.gif': 'image/gif',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp'
  };
  const mimeType = mimeTypes[extension];
  if (!mimeType) return '';

  return `data:${mimeType};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

function normalizePeriodLabel(description, fallbackCode) {
  const text = String(description || '').trim();
  if (text) return text;
  return `Período ${fallbackCode}`;
}

function isRegularBimester(description) {
  return /^([1-4])º\s*bimestre$/i.test(String(description || '').trim());
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatGrade(value) {
  const number = toNumber(value);
  if (number === null) return '';
  return number.toFixed(1).replace('.', ',');
}

function formatAbsence(value) {
  if (value === null || value === undefined || value === '') return '';
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : '';
}

function formatDateBR(value) {
  if (!value) return 'Não informado';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Não informado';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function roundOne(value) {
  return Math.round(Number(value) * 10) / 10;
}

function countBusinessDays(start, end) {
  if (!start || !end) return null;

  const begin = new Date(start);
  const finish = new Date(end);
  if (Number.isNaN(begin.getTime()) || Number.isNaN(finish.getTime()) || finish < begin) {
    return null;
  }

  begin.setHours(12, 0, 0, 0);
  finish.setHours(12, 0, 0, 0);

  let total = 0;
  const current = new Date(begin);
  while (current <= finish) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) total += 1;
    current.setDate(current.getDate() + 1);
  }

  return total;
}

function legacySituacaoFinal(configs, periodMap) {
  const minimumAverage = 5;
  const configCodes = new Set(configs.map(config => Number(config.cod)));
  const noteValue = code => {
    const note = toNumber(periodMap[code] && periodMap[code].nota);
    return note === null ? -1 : note;
  };

  let retorno = '';
  let mediaFinal = -1;

  const nota1 = noteValue(1);
  const nota11 = noteValue(11);
  const nota2 = noteValue(2);
  const nota22 = noteValue(22);
  const nota3 = noteValue(3);
  const nota33 = noteValue(33);
  const nota4 = noteValue(4);
  const nota44 = noteValue(44);
  const nota12 = noteValue(12);
  const nota34 = noteValue(34);
  const nota5 = noteValue(5);
  const nota6 = noteValue(6);

  if (nota5 >= 0) mediaFinal = nota5;
  if (nota6 >= 0) mediaFinal = nota6;

  if (configCodes.has(11) && nota1 < minimumAverage) {
    if (nota11 < 0) retorno = 'Recuperação Bimestral';
    mediaFinal = nota1;
  }

  if (configCodes.has(22) && nota2 < minimumAverage) {
    if (nota22 < 0) retorno = 'Recuperação Bimestral';
    mediaFinal = nota2;
  }

  if (configCodes.has(33) && nota3 < minimumAverage) {
    if (nota33 < 0) retorno = 'Recuperação Bimestral';
    mediaFinal = nota3;
  }

  if (configCodes.has(44) && nota4 < minimumAverage) {
    if (nota44 < 0) retorno = 'Recuperação Bimestral';
    mediaFinal = nota4;
  }

  if (configCodes.has(12)) {
    if (((nota1 + nota2) < (minimumAverage * 2)) && ((nota11 + nota22) < (minimumAverage * 2)) && nota1 >= 0 && nota2 >= 0) {
      if (nota12 < 0) retorno = 'Recuperação Semestral';
    }
  }

  if (configCodes.has(34)) {
    if (((nota3 + nota4) < (minimumAverage * 2)) && ((nota33 + nota44) < (minimumAverage * 2)) && nota3 >= 0 && nota4 >= 0) {
      if (nota34 < 0) retorno = 'Recuperação Semestral';
    }
  }

  let notaFinal1 = -1;
  let notaFinal2 = -1;
  let notaFinal3 = -1;
  let notaFinal4 = -1;

  if (nota1 >= 0) notaFinal1 = nota1;
  if (nota11 >= 0) notaFinal1 = nota11;
  if (nota12 >= 0) notaFinal1 = nota12;

  if (nota2 >= 0) notaFinal2 = nota2;
  if (nota22 >= 0) notaFinal2 = nota22;
  if (nota12 >= 0) notaFinal2 = nota12;

  if (nota3 >= 0) notaFinal3 = nota3;
  if (nota33 >= 0) notaFinal3 = nota33;
  if (nota34 >= 0) notaFinal3 = nota34;

  if (nota4 >= 0) notaFinal4 = nota4;
  if (nota44 >= 0) notaFinal4 = nota44;
  if (nota34 >= 0) notaFinal4 = nota34;

  const somaFinais = notaFinal1 + notaFinal2 + notaFinal3 + notaFinal4;
  if (notaFinal1 >= 0 && notaFinal2 >= 0 && notaFinal3 >= 0 && notaFinal4 >= 0) {
    mediaFinal = roundOne(somaFinais / 4);
  }

  if (configCodes.has(5)) {
    if ((somaFinais < (minimumAverage * 4)) && (notaFinal1 >= 0 && notaFinal2 >= 0 && notaFinal3 >= 0 && notaFinal4 >= 0)) {
      retorno = 'Recuperação Final';
      mediaFinal = roundOne(somaFinais / 4);
    }
  }

  if (configCodes.has(6)) {
    if (nota5 >= 0 && nota5 < minimumAverage) {
      retorno = 'Recuperação Especial';
      mediaFinal = roundOne(nota5);
    }
  }

  if ((somaFinais >= (minimumAverage * 4)) || (nota5 >= minimumAverage) || (nota6 >= minimumAverage)) {
    retorno = 'Aprovado';
    if (nota5 >= minimumAverage) mediaFinal = roundOne(nota5);
    else if (nota6 >= minimumAverage) mediaFinal = roundOne(nota6);
    else mediaFinal = roundOne(somaFinais / 4);
  }

  const temFinal = configCodes.has(5);
  const temEspecial = configCodes.has(6);

  if (
    (somaFinais < (minimumAverage * 4)) &&
    (notaFinal1 >= 0 && notaFinal2 >= 0 && notaFinal3 >= 0 && notaFinal4 >= 0) &&
    (nota5 < minimumAverage) &&
    (nota6 < minimumAverage) &&
    ((nota5 >= 0 && temFinal) || !temFinal) &&
    ((nota6 >= 0 && temEspecial) || !temEspecial)
  ) {
    retorno = 'Reprovado';

    if (temEspecial) {
      mediaFinal = roundOne(Math.max(somaFinais / 4, nota6));
    } else if (temFinal) {
      mediaFinal = roundOne(Math.max(somaFinais / 4, nota5));
    } else {
      mediaFinal = roundOne(somaFinais / 4);
    }
  }

  if (notaFinal4 < 0) mediaFinal = -1;

  return {
    finalAverage: mediaFinal >= 0 ? mediaFinal : null,
    status: retorno,
    minimumAverage
  };
}

function buildTextTone(status) {
  if (!status) return '#000000';
  return status === 'Aprovado' ? '#000000' : '#ff0000';
}

function buildCellTone(value, minimumAverage) {
  const parsed = toNumber(value);
  if (parsed === null) return '';
  return parsed < minimumAverage ? '#ff0000' : '#000000';
}

function buildTurmaLabel(row) {
  if (!row) return '-';
  if (row.serie) return row.serie;
  if (row.numero) return `${row.numero}º ano`;
  return '-';
}

function buildCargaHorariaFixa(row) {
  const numeroInformado = Number(row && row.numero);
  const serieTexto = String(row && row.serie || '');
  const serieEncontrada = serieTexto.match(/^\s*([1-9])\s*(?:º|o|ª)?\s*(?:ano|s[ée]rie)?\b/i);
  const numeroAno = serieEncontrada
    ? Number(serieEncontrada[1])
    : (numeroInformado >= 1 && numeroInformado <= 9 ? numeroInformado : null);
  if (numeroAno >= 1 && numeroAno <= 5) return 800;
  if (numeroAno >= 6 && numeroAno <= 9) return 1000;
  return null;
}

async function getSearchResults(nomeFiltro) {
  if (!nomeFiltro) return [];

  const [rows] = await pool.query(
    `
    SELECT
      ta.cd_aluno,
      u.nome,
      MAX(ta.ano) AS ultimo_ano
    FROM turma_ano ta
    INNER JOIN usuario u ON u.cod = ta.cd_aluno
    WHERE u.nome LIKE ?
    GROUP BY ta.cd_aluno, u.nome
    ORDER BY u.nome
    LIMIT 50
    `,
    [`%${nomeFiltro}%`]
  );

  return rows.map(row => ({
    cd_aluno: Number(row.cd_aluno),
    nome: row.nome || `Aluno ${row.cd_aluno}`,
    ultimoAno: row.ultimo_ano ? Number(row.ultimo_ano) : null
  }));
}

async function buildHistoricoAluno(cdAluno) {
  const [[alunoRow]] = await pool.query(
    `
    SELECT
      cod,
      nome,
      nr_matricula,
      dt_nascimento,
      naturalidade,
      nacionalidade,
      raca,
      endereco,
      bairro,
      cidade,
      nome_pai,
      nome_mae,
      ci,
      estado_civil
    FROM usuario
    WHERE cod = ?
    LIMIT 1
    `,
    [cdAluno]
  );

  if (!alunoRow) {
    return {
      aluno: null,
      anos: []
    };
  }

  const [anosRows] = await pool.query(
    `
    SELECT DISTINCT ano_nota AS ano
    FROM nota
    WHERE cd_aluno = ? AND ano_nota IS NOT NULL
    ORDER BY ano_nota DESC
    `,
    [cdAluno]
  );

  const anos = [];

  for (const yearRow of anosRows) {
    const ano = Number(yearRow.ano);

    const [configRows] = await pool.query(
      `
      SELECT b.cod, b.descricao, b.ordem
      FROM conf_boletim cb
      INNER JOIN Bimestre b ON b.cod = cb.cod_controle_nota
      WHERE cb.ano = ?
      ORDER BY b.ordem, b.cod
      `,
      [ano]
    );

    const [turmaAnoRows] = await pool.query(
      `
      SELECT cd_turma
      FROM turma_ano
      WHERE cd_aluno = ? AND ano = ?
      ORDER BY cod DESC
      `,
      [cdAluno, ano]
    );
    const officialTurmaIds = new Set(
      turmaAnoRows.map(row => Number(row.cd_turma || 0)).filter(id => id > 0)
    );

    const [notaRows] = await pool.query(
      `
      SELECT
        n.cd_materia,
        n.flg_bi,
        n.nota,
        n.falta,
        n.cd_turma,
        m.dsc_materia,
        m.ordem AS ordem_materia,
        t.numero,
        t.serie,
        t.curso,
        t.turno
      FROM nota n
      LEFT JOIN materia m ON m.cd_materia = n.cd_materia
      LEFT JOIN turma t ON t.cd_turma = n.cd_turma
      WHERE n.cd_aluno = ?
        AND n.ano_nota = ?
      ORDER BY m.ordem IS NULL, m.ordem, n.flg_bi
      `,
      [cdAluno, ano]
    );

    if (!notaRows.length) continue;

    const notaRowsDaTurma = officialTurmaIds.size
      ? notaRows.filter(row => officialTurmaIds.has(Number(row.cd_turma)))
      : [];
    const effectiveNotaRows = notaRowsDaTurma.length ? notaRowsDaTurma : notaRows;

    let configs = configRows.map(row => ({
      cod: Number(row.cod),
      label: normalizePeriodLabel(row.descricao, row.cod),
      description: String(row.descricao || '').trim(),
      ordem: row.ordem,
      isRegular: isRegularBimester(row.descricao)
    }));

    if (!configs.length) {
      const periodCodes = Array.from(new Set(effectiveNotaRows.map(row => Number(row.flg_bi)).filter(Number.isFinite))).sort((a, b) => a - b);
      configs = periodCodes.map(code => ({
        cod: code,
        label: normalizePeriodLabel('', code),
        description: '',
        ordem: code,
        isRegular: false
      }));
    }

    const materiasMap = new Map();
    const turmaCounter = new Map();

    effectiveNotaRows.forEach(row => {
      const materiaId = Number(row.cd_materia);
      const materiaNome = row.dsc_materia || `Matéria ${materiaId}`;
      const periodCode = Number(row.flg_bi);
      const turmaId = Number(row.cd_turma || 0);

      if (turmaId > 0) {
        turmaCounter.set(turmaId, (turmaCounter.get(turmaId) || 0) + 1);
      }

      if (!materiasMap.has(materiaId)) {
        materiasMap.set(materiaId, {
          codMateria: materiaId,
          nomeMateria: materiaNome,
          ordemMateria: row.ordem_materia,
          periodMap: {}
        });
      }

      const periodMap = materiasMap.get(materiaId).periodMap;
      const existingPeriod = periodMap[periodCode];
      const hasNewGrade = toNumber(row.nota) !== null;
      const hasExistingGrade = existingPeriod && toNumber(existingPeriod.nota) !== null;

      if (!existingPeriod || hasNewGrade || !hasExistingGrade) {
        periodMap[periodCode] = {
          nota: row.nota,
          falta: row.falta
        };
      }
    });

    let turmaPreferida = null;
    if (turmaCounter.size) {
      const bestTurmaId = Array.from(turmaCounter.entries()).sort((a, b) => b[1] - a[1])[0][0];
      turmaPreferida = effectiveNotaRows.find(row => Number(row.cd_turma) === bestTurmaId) || null;
    }

    const turmaId = turmaPreferida ? Number(turmaPreferida.cd_turma || 0) : 0;
    let cargaHorariaMap = new Map();
    let cargaHorariaTotal = null;

    if (turmaId > 0) {
      const [periodRows] = await pool.query(
        `
        SELECT dt_inicio, dt_termino
        FROM nota_periodo
        WHERE ano = ?
          AND dt_inicio IS NOT NULL
          AND dt_termino IS NOT NULL
        `,
        [ano]
      );

      const totalDiasUteis = periodRows.reduce((sum, row) => {
        const dias = countBusinessDays(row.dt_inicio, row.dt_termino);
        return sum + (dias || 0);
      }, 0);

      const [cargaRows] = await pool.query(
        `
        SELECT cod_materia, qtd_aula
        FROM materia_turma
        WHERE cd_turma = ?
          AND ano = ?
        `,
        [turmaId, ano]
      );

      cargaHorariaMap = new Map(
        cargaRows.map(row => {
          const qtdAula = Number(row.qtd_aula) || 0;
          const cargaHoraria = totalDiasUteis > 0 ? Math.round((qtdAula * totalDiasUteis) / 5) : null;
          return [Number(row.cod_materia), cargaHoraria];
        })
      );

      cargaHorariaTotal = buildCargaHorariaFixa(turmaPreferida);
    }

    const materias = Array.from(materiasMap.values())
      .sort((materiaA, materiaB) => {
        const ordemA = materiaA.ordemMateria == null ? Number.POSITIVE_INFINITY : Number(materiaA.ordemMateria);
        const ordemB = materiaB.ordemMateria == null ? Number.POSITIVE_INFINITY : Number(materiaB.ordemMateria);
        return ordemA - ordemB || materiaA.nomeMateria.localeCompare(materiaB.nomeMateria, 'pt-BR');
      })
      .map(materia => {
        const finalResult = legacySituacaoFinal(configs, materia.periodMap);
        const periodos = configs.map(config => ({
          cod: config.cod,
          label: config.label,
          nota: formatGrade(materia.periodMap[config.cod] && materia.periodMap[config.cod].nota),
          falta: formatAbsence(materia.periodMap[config.cod] && materia.periodMap[config.cod].falta),
          noteColor: buildCellTone(materia.periodMap[config.cod] && materia.periodMap[config.cod].nota, finalResult.minimumAverage)
        }));

        return {
          codMateria: materia.codMateria,
          nomeMateria: materia.nomeMateria,
          ordemMateria: materia.ordemMateria,
          periodos,
          cargaHoraria: cargaHorariaMap.has(materia.codMateria) ? cargaHorariaMap.get(materia.codMateria) : null,
          mediaFinal: formatGrade(finalResult.finalAverage),
          mediaColor: buildCellTone(finalResult.finalAverage, finalResult.minimumAverage),
          situacaoFinal: finalResult.status,
          situacaoColor: buildTextTone(finalResult.status)
        };
      });

    anos.push({
      ano,
      turmaLabel: buildTurmaLabel(turmaPreferida),
      configs,
      materias,
      cargaHorariaTotal
    });
  }

  return {
    aluno: {
      cod: Number(alunoRow.cod),
      nome: alunoRow.nome || `Aluno ${alunoRow.cod}`,
      matricula: alunoRow.nr_matricula || 'Não informado',
      dataNascimento: formatDateBR(alunoRow.dt_nascimento),
      naturalidade: alunoRow.naturalidade || 'Não informado',
      nacionalidade: alunoRow.nacionalidade || 'Não informado',
      cor: alunoRow.raca || 'Não informado',
      documento: alunoRow.ci || 'Não informado',
      estadoCivil: alunoRow.estado_civil || 'Não informado',
      endereco: alunoRow.endereco || 'Não informado',
      bairro: alunoRow.bairro || 'Não informado',
      cidade: alunoRow.cidade || 'Não informado',
      pai: alunoRow.nome_pai || 'Não informado',
      mae: alunoRow.nome_mae || 'Não informado'
    },
    anos
  };
}

module.exports = {
  buildHistoricoAluno,
  list: async (req, res) => {
    const printMode = String(req.query.print || '').trim() === '1';
    const nomeFiltro = String(req.query.nome || '').trim();
    const selectedAlunoId = Number(req.query.aluno || 0);
    const observacoes = String(req.query.observacoes || '').trim();

    if (printMode) {
      const historico = await buildHistoricoAluno(selectedAlunoId);
      const aviso = !historico.aluno
        ? 'Aluno não encontrado.'
        : (!historico.anos.length ? 'Esse aluno não possui notas lançadas para histórico.' : '');

      return res.render('historico_escolar/index', {
        user: req.session.user,
        printMode: true,
        nomeFiltro: '',
        resultados: [],
        historico,
        aviso,
        observacoes,
        schoolLogoPath: '/img/logo.png',
        signatures: {
          secretary: readPrivateSignature('carimbo_secretario.png'),
          director: readPrivateSignature('diretor_carimbo.png')
        }
      });
    }

    const resultados = await getSearchResults(nomeFiltro);

    return res.render('historico_escolar/index', {
      user: req.session.user,
      printMode: false,
      nomeFiltro,
      resultados,
      historico: { aluno: null, anos: [] },
      aviso: '',
      observacoes: '',
      schoolLogoPath: '/img/logo.png'
    });
  },

  suggest: async (req, res) => {
    const query = String(req.query.q || '').trim();
    if (!query) return res.json([]);

    const rows = await getSearchResults(query);
    return res.json(rows.map(row => ({
      id: row.cd_aluno,
      nome: row.nome,
      ultimoAno: row.ultimoAno
    })));
  }
};
