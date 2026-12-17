const pool = require('../config/db');

const MAPAO_SUBJECTS = [
  { label: 'L. Portuguesa', aliases: ['l portuguesa', 'lingua portuguesa', 'portugues'] },
  { label: 'Redação', aliases: ['redacao'] },
  { label: 'Ed. Artística', aliases: ['ed artistica', 'artes', 'educacao artistica'] },
  { label: 'História', aliases: ['historia'] },
  { label: 'Geografia', aliases: ['geografia'] },
  { label: 'Ciências', aliases: ['ciencias'] },
  { label: 'Matemática', aliases: ['matematica'] }
];

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

function formatGrade(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(1).replace('.', ',') : '-';
}

function normalizeSubjectName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function getFilters(ano) {
  const [anos] = await pool.query('SELECT DISTINCT ano FROM turma_ano WHERE ano IS NOT NULL ORDER BY ano DESC');
  const turmaParams = ano ? [ano] : [];
  const [turmas] = await pool.query(`
    SELECT cd_turma, numero, serie, curso, turno,
      CONCAT_WS(' - ', numero, serie, curso, turno) AS descricao
    FROM turma
    ${ano ? 'WHERE cd_turma IN (SELECT DISTINCT cd_turma FROM turma_ano WHERE ano = ?)' : ''}
    ORDER BY numero, serie, curso, turno
  `, turmaParams);
  return { anos: anos.map(row => row.ano), turmas };
}

function normalizeOptions(query) {
  return {
    ano: String(query.ano || '').trim(),
    turma: String(query.cd_turma || '').trim(),
    aluno: String(query.aluno || '').trim()
  };
}

async function getStudents(options) {
  const conditions = ['ta.ano = ?'];
  const params = [options.ano];
  if (options.turma) { conditions.push('ta.cd_turma = ?'); params.push(options.turma); }
  if (options.aluno) { conditions.push('u.nome LIKE ?'); params.push(`%${options.aluno}%`); }
  const [rows] = await pool.query(`
    SELECT ta.cd_aluno, ta.cd_turma, ta.nr_diario, u.nome
    FROM turma_ano ta INNER JOIN usuario u ON u.cod = ta.cd_aluno
    WHERE ${conditions.join(' AND ')}
    ORDER BY CAST(COALESCE(ta.nr_diario, 999999) AS UNSIGNED), u.nome
  `, params);
  return rows;
}

async function buildMapao(options, selectedIds) {
  const students = await getStudents(options);
  if (!options.ano || !options.turma) return { students, materias: [], blocks: [], rows: [] };

  const [configRows] = await pool.query(`
    SELECT b.cod, b.descricao, b.ordem
    FROM conf_boletim cb
    INNER JOIN Bimestre b ON b.cod = cb.cod_controle_nota
    WHERE cb.ano = ?
    ORDER BY b.ordem, b.cod
  `, [options.ano]);
  const blocks = configRows.map(row => ({
    code: Number(row.cod),
    label: String(row.descricao || `Período ${row.cod}`).trim()
  }));

  const [materiasRows] = await pool.query(`
    SELECT
      mt.cod_materia,
      m.dsc_materia,
      m.ordem AS ordem_materia,
      MIN(COALESCE(mt.ordem, 9999)) AS ordem_turma
    FROM materia_turma mt INNER JOIN materia m ON m.cd_materia = mt.cod_materia
    WHERE mt.ano = ? AND mt.cd_turma = ?
    GROUP BY mt.cod_materia, m.dsc_materia, m.ordem
    ORDER BY m.ordem IS NULL, m.ordem, ordem_turma, m.dsc_materia
  `, [options.ano, options.turma]);
  const configuredSubjects = new Map(
    materiasRows.map(materia => [normalizeSubjectName(materia.dsc_materia), materia])
  );
  const materias = MAPAO_SUBJECTS
    .map((subject, mapaoPosition) => {
      const materia = subject.aliases
        .map(alias => configuredSubjects.get(normalizeSubjectName(alias)))
        .find(Boolean);
      return materia ? { ...materia, dsc_materia: subject.label, mapaoPosition } : null;
    })
    .filter(Boolean)
    .sort((materiaA, materiaB) => {
      const ordemA = materiaA.ordem_materia == null ? Number.POSITIVE_INFINITY : Number(materiaA.ordem_materia);
      const ordemB = materiaB.ordem_materia == null ? Number.POSITIVE_INFINITY : Number(materiaB.ordem_materia);
      const ordemTurmaA = materiaA.ordem_turma == null ? Number.POSITIVE_INFINITY : Number(materiaA.ordem_turma);
      const ordemTurmaB = materiaB.ordem_turma == null ? Number.POSITIVE_INFINITY : Number(materiaB.ordem_turma);
      return ordemA - ordemB || ordemTurmaA - ordemTurmaB || materiaA.mapaoPosition - materiaB.mapaoPosition;
    })
    .map(({ mapaoPosition, ...materia }) => materia);
  if (!students.length || !materias.length || !blocks.length) return { students, materias, blocks, rows: [] };
  const ids = selectedIds.length ? selectedIds : students.map(row => row.cd_aluno);
  const realMateriaIds = materias.filter(materia => materia.cod_materia).map(materia => materia.cod_materia);
  const [notes] = ids.length && realMateriaIds.length ? await pool.query(`
    SELECT cd_aluno, cd_materia, flg_bi,
      AVG(CAST(REPLACE(nota, ',', '.') AS DECIMAL(6,2))) AS media,
      SUM(COALESCE(falta, 0)) AS faltas
    FROM nota
    WHERE ano_nota = ? AND cd_turma = ? AND cd_aluno IN (?) AND cd_materia IN (?)
    GROUP BY cd_aluno, cd_materia, flg_bi
  `, [options.ano, options.turma, ids, realMateriaIds]) : [[]];
  const noteMap = new Map(notes.map(row => [`${row.cd_aluno}:${row.cd_materia}:${row.flg_bi}`, row]));
  const filteredStudents = students.filter(row => ids.includes(Number(row.cd_aluno)));
  const rows = filteredStudents.map(student => ({
    ...student,
    blocks: blocks.map(block => ({
      grades: materias.map(materia => {
        const note = materia.cod_materia
          ? noteMap.get(`${student.cd_aluno}:${materia.cod_materia}:${block.code}`)
          : null;
        return note ? formatGrade(note.media) : '';
      }),
      faltas: notes
        .filter(note => Number(note.cd_aluno) === Number(student.cd_aluno) && Number(note.flg_bi) === block.code)
        .reduce((total, note) => total + (Number(note.faltas) || 0), 0)
    }))
  }));
  return { students: filteredStudents, materias, blocks, rows };
}

async function buildFicha(alunoId, ano) {
  if (!alunoId) return { aluno: null, matriculas: [], notas: [] };
  const [alunos] = await pool.query(`
    SELECT cod, nr_matricula, dt_nascimento, nome, sexo, foto, nome_pai, nome_mae, endereco,
      numero, complemento, bairro, cidade, telefone1, telefone2, email, naturalidade,
      nacionalidade, raca, ci, cpf_responsavel, responsavel
    FROM usuario WHERE cod = ? LIMIT 1
  `, [alunoId]);
  const aluno = alunos[0];
  if (!aluno) return { aluno: null, matriculas: [], notas: [] };
  const [matriculas] = await pool.query(`
    SELECT ta.ano, ta.cd_turma, ta.nr_diario, t.numero, t.serie, t.curso, t.turno
    FROM turma_ano ta LEFT JOIN turma t ON t.cd_turma = ta.cd_turma
    WHERE ta.cd_aluno = ? ${ano ? 'AND ta.ano = ?' : ''} ORDER BY ta.ano DESC
  `, ano ? [alunoId, ano] : [alunoId]);
  const [notas] = await pool.query(`
    SELECT n.ano_nota AS ano, m.dsc_materia AS materia,
      AVG(CAST(REPLACE(n.nota, ',', '.') AS DECIMAL(6,2))) AS media,
      SUM(COALESCE(n.falta, 0)) AS faltas
    FROM nota n INNER JOIN materia m ON m.cd_materia = n.cd_materia
    WHERE n.cd_aluno = ? ${ano ? 'AND n.ano_nota = ?' : ''}
    GROUP BY n.ano_nota, n.cd_materia, m.dsc_materia ORDER BY n.ano_nota DESC, m.dsc_materia
  `, ano ? [alunoId, ano] : [alunoId]);
  return {
    aluno: { ...aluno, dataNascimento: formatDate(aluno.dt_nascimento) },
    matriculas,
    notas: notas.map(row => ({ ...row, media: formatGrade(row.media) }))
  };
}

module.exports = { getFilters, normalizeOptions, getStudents, buildMapao, buildFicha };
