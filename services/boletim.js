const pool = require('../config/db');

function buildPhotoSrc(rawPhoto) {
  const photo = rawPhoto ? String(rawPhoto).trim() : '';
  if (!photo) return '';

  if (
    photo.startsWith('data:image') ||
    photo.startsWith('http://') ||
    photo.startsWith('https://') ||
    photo.startsWith('/')
  ) {
    return photo;
  }

  const fileName = photo.split('/').pop().split('\\').pop().trim();
  return fileName ? `/media/fotos/${encodeURIComponent(fileName)}` : '';
}

function normalizePeriodLabel(description) {
  const text = String(description || '').trim();
  if (!text) return 'Período';
  return text;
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

function roundOne(value) {
  return Math.round(Number(value) * 10) / 10;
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

function buildCellTone(value, minimumAverage) {
  const parsed = toNumber(value);
  if (parsed === null) return '';
  return parsed < minimumAverage ? '#ff0000' : '#000000';
}

function buildTextTone(status) {
  if (!status) return '#000000';
  return status === 'Aprovado' ? '#000000' : '#ff0000';
}

function buildTurmaBoletimLabel(turma) {
  if (!turma) return '';
  if (turma.numero && turma.serie) return `${turma.numero}º ${turma.serie}`;
  if (turma.numero) return `${turma.numero}º ano`;
  return turma.descricao || '';
}

async function getBoletimBaseData() {
  const [anosRows] = await pool.query(
    'SELECT DISTINCT ano FROM conf_boletim WHERE ano IS NOT NULL ORDER BY ano DESC'
  );
  const anos = anosRows.map(row => row.ano);

  const [turmasRows] = await pool.query(
    `
    SELECT
      t.cd_turma,
      t.numero,
      t.serie,
      t.curso,
      t.turno,
      CONCAT_WS(' - ', t.numero, t.serie, t.curso, t.turno) AS descricao
    FROM turma t
    ORDER BY t.numero, t.serie, t.curso, t.turno
    `
  );

  const turmas = [{
    cd_turma: 0,
    numero: 0,
    serie: 'Todas',
    curso: '',
    turno: '',
    descricao: 'Todas'
  }, ...turmasRows];

  return { anos, turmas };
}

async function buildBoletimViewModel(options = {}) {
  const printMode = options.printMode === true;
  const selectedAlunoIds = Array.isArray(options.selectedAlunoIds)
    ? options.selectedAlunoIds.map(value => Number(value)).filter(value => Number.isInteger(value) && value > 0)
    : [];
  const anoSelecionado = options.anoSelecionado ? String(options.anoSelecionado).trim() : '';
  const alunoFiltro = options.alunoFiltro ? String(options.alunoFiltro).trim() : '';
  let turmaSelecionada = options.turmaSelecionada ? String(options.turmaSelecionada).trim() : '';

  const { anos, turmas } = await getBoletimBaseData();

  if (turmaSelecionada && !turmas.some(turma => String(turma.cd_turma) === turmaSelecionada)) {
    turmaSelecionada = '';
  }

  let boletimConfigs = [];
  let materias = [];
  let alunos = [];
  let boletins = [];
  let turmaAtual = null;
  let aviso = '';

  const turmaSelecionadaNumero = Number(turmaSelecionada || 0);

  if (anoSelecionado && turmaSelecionada && turmaSelecionadaNumero > 0) {
    turmaAtual = turmas.find(turma => String(turma.cd_turma) === turmaSelecionada) || null;

    const [configRows] = await pool.query(
      `
      SELECT b.cod, b.descricao, b.flg_final, b.ordem
      FROM conf_boletim cb
      INNER JOIN Bimestre b ON b.cod = cb.cod_controle_nota
      WHERE cb.ano = ?
      ORDER BY b.ordem, b.cod
      `,
      [anoSelecionado]
    );

    boletimConfigs = configRows.map(row => ({
      cod: Number(row.cod),
      label: normalizePeriodLabel(row.descricao),
      description: String(row.descricao || '').trim(),
      ordem: row.ordem,
      isRegular: isRegularBimester(row.descricao)
    }));

    const [materiaRows] = await pool.query(
      `
      SELECT
        mt.cod_materia,
        m.dsc_materia,
        m.ordem AS ordem_materia,
        MIN(COALESCE(mt.ordem, 9999)) AS ordem_turma
      FROM materia_turma mt
      INNER JOIN materia m ON m.cd_materia = mt.cod_materia
      WHERE mt.ano = ? AND mt.cd_turma = ?
      GROUP BY mt.cod_materia, m.dsc_materia, m.ordem
      ORDER BY m.ordem IS NULL, m.ordem, ordem_turma, m.dsc_materia
      `,
      [anoSelecionado, turmaSelecionada]
    );
    materias = materiaRows;

    const alunoConditions = ['ta.ano = ?'];
    const alunoParams = [anoSelecionado];

    if (turmaSelecionadaNumero > 0) {
      alunoConditions.push('ta.cd_turma = ?');
      alunoParams.push(turmaSelecionada);
    }

    if (alunoFiltro) {
      alunoConditions.push('u.nome LIKE ?');
      alunoParams.push(`%${alunoFiltro}%`);
    }

    const [alunoRows] = await pool.query(
      `
      SELECT
        ta.cd_aluno,
        ta.nr_diario,
        ta.cd_turma,
        u.nome,
        u.foto
      FROM turma_ano ta
      LEFT JOIN usuario u ON u.cod = ta.cd_aluno
      WHERE ${alunoConditions.join(' AND ')}
      ORDER BY CAST(COALESCE(ta.nr_diario, 999999) AS UNSIGNED), u.nome
      `,
      alunoParams
    );

    alunos = alunoRows.map(row => ({
      cd_aluno: Number(row.cd_aluno),
      cd_turma: Number(row.cd_turma),
      nome: row.nome || `Aluno ${row.cd_aluno}`,
      nr_diario: row.nr_diario,
      fotoSrc: buildPhotoSrc(row.foto)
    }));

    if (!boletimConfigs.length) {
      aviso = 'Nenhuma configuração de boletim foi encontrada para o ano selecionado.';
    } else if (!materias.length) {
      aviso = 'Nenhuma matéria foi encontrada para a turma e ano selecionados.';
    } else if (!alunos.length) {
      aviso = 'Nenhum aluno foi encontrado para a turma e ano selecionados.';
    }

    let noteRows = [];
    if (boletimConfigs.length && materias.length && alunos.length) {
      const [rows] = await pool.query(
        `
        SELECT cd_aluno, cd_materia, flg_bi, nota, falta, flg_aprovada
        FROM nota
        WHERE ano_nota = ?
          AND cd_turma = ?
          AND cd_aluno IN (?)
          AND cd_materia IN (?)
          AND flg_bi IN (?)
        `,
        [
          anoSelecionado,
          turmaSelecionada,
          alunos.map(aluno => aluno.cd_aluno),
          materias.map(materia => materia.cod_materia),
          boletimConfigs.map(config => config.cod)
        ]
      );
      noteRows = rows;
    }

    const noteMap = new Map();
    noteRows.forEach(row => {
      const alunoId = Number(row.cd_aluno);
      const materiaId = Number(row.cd_materia);
      const periodoId = Number(row.flg_bi);
      const key = `${alunoId}:${materiaId}`;

      if (!noteMap.has(key)) noteMap.set(key, {});
      noteMap.get(key)[periodoId] = {
        nota: row.nota,
        falta: row.falta,
        flg_aprovada: row.flg_aprovada
      };
    });

    boletins = alunos.map(aluno => {
      const materiasBoletim = materias.map(materia => {
        const periodMap = noteMap.get(`${aluno.cd_aluno}:${Number(materia.cod_materia)}`) || {};
        const finalResult = legacySituacaoFinal(boletimConfigs, periodMap);
        const periodos = boletimConfigs.map(config => ({
          cod: config.cod,
          label: config.label,
          nota: formatGrade(periodMap[config.cod] && periodMap[config.cod].nota),
          falta: formatAbsence(periodMap[config.cod] && periodMap[config.cod].falta),
          noteColor: buildCellTone(periodMap[config.cod] && periodMap[config.cod].nota, finalResult.minimumAverage)
        }));

        return {
          codMateria: Number(materia.cod_materia),
          nomeMateria: materia.dsc_materia,
          periodos,
          mediaFinal: formatGrade(finalResult.finalAverage),
          mediaColor: buildCellTone(finalResult.finalAverage, finalResult.minimumAverage),
          situacaoFinal: finalResult.status,
          situacaoColor: buildTextTone(finalResult.status)
        };
      });

      return {
        cd_aluno: aluno.cd_aluno,
        nome: aluno.nome,
        nr_diario: aluno.nr_diario,
        fotoSrc: aluno.fotoSrc,
        ano: anoSelecionado,
        turmaBoletim: turmaAtual && turmaAtual.serie ? turmaAtual.serie : buildTurmaBoletimLabel(turmaAtual),
        materias: materiasBoletim
      };
    });

    if (printMode && selectedAlunoIds.length) {
      const selectedSet = new Set(selectedAlunoIds);
      boletins = boletins.filter(boletim => selectedSet.has(Number(boletim.cd_aluno)));
    }
  } else if (anoSelecionado && turmaSelecionada === '0') {
    aviso = 'Selecione uma turma específica para montar o boletim.';
  }

  return {
    anos,
    turmas,
    anoSelecionado,
    turmaSelecionada,
    alunoFiltro,
    boletimConfigs,
    boletins,
    aviso,
    printMode,
    schoolLogoPath: '/img/logo.png',
    turmaAtual
  };
}

function getCurrentSchoolYear() {
  return new Date().getFullYear();
}

async function buildCurrentStudentBoletimViewModel(studentId) {
  const normalizedStudentId = Number(studentId);
  const currentYear = getCurrentSchoolYear();

  const [turmaRows] = await pool.query(
    `
    SELECT cd_turma
    FROM turma_ano
    WHERE cd_aluno = ?
      AND ano = ?
    ORDER BY cd_turma
    LIMIT 1
    `,
    [normalizedStudentId, currentYear]
  );

  if (!turmaRows.length || !turmaRows[0].cd_turma) {
    const error = new Error('Não encontrei matrícula do aluno no ano corrente.');
    error.code = 'REPORT_CARD_NOT_FOUND_FOR_CURRENT_YEAR';
    throw error;
  }

  const viewModel = await buildBoletimViewModel({
    printMode: true,
    selectedAlunoIds: [normalizedStudentId],
    anoSelecionado: String(currentYear),
    turmaSelecionada: String(turmaRows[0].cd_turma)
  });

  if (!Array.isArray(viewModel.boletins) || !viewModel.boletins.length) {
    const error = new Error(viewModel.aviso || 'Não encontrei boletim disponível para o ano corrente.');
    error.code = 'REPORT_CARD_NOT_FOUND_FOR_CURRENT_YEAR';
    throw error;
  }

  return viewModel;
}

module.exports = {
  buildBoletimViewModel,
  buildCurrentStudentBoletimViewModel,
  getBoletimBaseData,
  getCurrentSchoolYear
};