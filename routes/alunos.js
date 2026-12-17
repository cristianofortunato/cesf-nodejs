const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { buildHistoricoAluno } = require('../controllers/historico_escolar');
const { requestOpenRouterChat, getOpenRouterConfig } = require('../services/openrouter');

// --- Upload de foto ---
const FOTOS_DIR = path.resolve(__dirname, '../storage/private/fotos');
if (!fs.existsSync(FOTOS_DIR)) fs.mkdirSync(FOTOS_DIR, { recursive: true });

const fotoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, FOTOS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `aluno_${Date.now()}_${Math.floor(Math.random() * 1e5)}${ext}`);
  }
});

const upload = multer({
  storage: fotoStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    if (allowed.includes(path.extname(file.originalname).toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de arquivo não suportado. Use JPG, PNG, GIF ou WebP.'));
    }
  }
});

// --- Helpers ---
function normalizePhone(v) {
  if (!v) return null;
  const digits = String(v).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 9)  return `(21) ${digits.slice(0, 5)}-${digits.slice(5)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  return digits || null;
}

function normalizeCep(v) {
  const digits = String(v ?? '').replace(/\D/g, '').slice(0, 8);
  return digits || null;
}

function str(v)  { const s = String(v ?? '').trim(); return s || null; }
function int(v)  { const n = parseInt(v, 10); return isNaN(n) ? null : n; }
function dt(v)   { const s = String(v ?? '').trim(); return s || null; }

const DEFAULT_ANALYSIS_PROMPT = 'Traga de forma resumida todo o historico do aluno, desde o ano que iniciou e se ainda estuda no colegio ou ja saiu, se teve muitas reprovacoes e uma analise de frequencia baseada em faltas.';

function formatDateIso(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

async function buildAlunoAiPayload(alunoId) {
  const [[alunoRow]] = await pool.query(
    `
    SELECT *
    FROM usuario
    WHERE cod = ?
      AND perfildousuario = 1
    LIMIT 1
    `,
    [alunoId]
  );

  if (!alunoRow) return null;

  const [turmasRows] = await pool.query(
    `
    SELECT
      ta.ano,
      ta.nr_diario,
      ta.cd_turma,
      t.numero,
      t.serie,
      t.curso,
      t.turno
    FROM turma_ano ta
    LEFT JOIN turma t ON t.cd_turma = ta.cd_turma
    WHERE ta.cd_aluno = ?
    ORDER BY ta.ano ASC, ta.cod ASC
    `,
    [alunoId]
  );

  const historico = await buildHistoricoAluno(alunoId);
  const anosComMatricula = turmasRows.map(row => Number(row.ano)).filter(Number.isFinite);
  const anosComHistorico = (historico.anos || []).map(item => Number(item.ano)).filter(Number.isFinite);
  const todosAnos = Array.from(new Set([...anosComMatricula, ...anosComHistorico])).sort((a, b) => a - b);
  const anoInicio = todosAnos.length ? todosAnos[0] : null;
  const anoFim = todosAnos.length ? todosAnos[todosAnos.length - 1] : null;
  const anoAtual = new Date().getFullYear();
  const stillEnrolled = !alunoRow.saida && (!anoFim || anoFim >= anoAtual);

  const anosResumo = (historico.anos || [])
    .slice()
    .sort((a, b) => Number(a.ano) - Number(b.ano))
    .map((anoItem) => {
      const materias = Array.isArray(anoItem.materias) ? anoItem.materias : [];
      const reprovacoes = materias.filter((materia) => String(materia.situacaoFinal || '').toLowerCase() === 'reprovado').length;
      const faltasTotal = materias.reduce((sum, materia) => {
        const periodos = Array.isArray(materia.periodos) ? materia.periodos : [];
        return sum + periodos.reduce((innerSum, periodo) => innerSum + (Number(periodo.falta) || 0), 0);
      }, 0);

      return {
        ano: anoItem.ano,
        turma: anoItem.turmaLabel || '-',
        quantidadeMaterias: materias.length,
        reprovacoes,
        faltasTotal,
        materias: materias.map((materia) => ({
          nome: materia.nomeMateria,
          mediaFinal: materia.mediaFinal || null,
          situacaoFinal: materia.situacaoFinal || null,
          cargaHoraria: materia.cargaHoraria,
          periodos: (Array.isArray(materia.periodos) ? materia.periodos : []).map((periodo) => ({
            periodo: periodo.label,
            nota: periodo.nota || null,
            falta: periodo.falta || null
          }))
        }))
      };
    });

  return {
    aluno: {
      cod: Number(alunoRow.cod),
      nome: alunoRow.nome || '',
      matricula: alunoRow.nr_matricula || null,
      dataNascimento: formatDateIso(alunoRow.dt_nascimento),
      sexo: alunoRow.sexo || null,
      raca: alunoRow.raca || null,
      estadoCivil: alunoRow.estado_civil || null,
      nacionalidade: alunoRow.nacionalidade || null,
      naturalidade: alunoRow.naturalidade || null,
      endereco: alunoRow.endereco || null,
      numero: alunoRow.numero || null,
      complemento: alunoRow.complemento || null,
      bairro: alunoRow.bairro || null,
      cidade: alunoRow.cidade || null,
      telefone1: alunoRow.telefone1 || null,
      telefone2: alunoRow.telefone2 || null,
      email: alunoRow.email || null,
      nomePai: alunoRow.nome_pai || null,
      nomeMae: alunoRow.nome_mae || null,
      responsavel: alunoRow.responsavel || null,
      transferencia: Boolean(Number(alunoRow.transferido || 0)),
      dataTransferencia: formatDateIso(alunoRow.data_transferencia),
      dataSaida: alunoRow.saida || null,
      anoInicio,
      anoUltimoRegistro: anoFim,
      estudaAtualmente: stillEnrolled
    },
    matriculas: turmasRows.map((row) => ({
      ano: row.ano,
      numeroDiario: row.nr_diario,
      turma: {
        codigo: row.cd_turma,
        numero: row.numero,
        serie: row.serie,
        curso: row.curso,
        turno: row.turno
      }
    })),
    historico: historico.aluno ? historico.aluno : null,
    anos: anosResumo
  };
}

function buildAlunoAnalysisMessages(prompt, alunoContexto) {
  const promptFinal = String(prompt || '').trim() || DEFAULT_ANALYSIS_PROMPT;

  return [
    {
      role: 'system',
      content: 'Voce e um assistente para secretaria escolar. Responda em portugues do Brasil, com objetividade, sem inventar dados e deixando claro quando alguma conclusao nao puder ser comprovada pelos dados enviados.'
    },
    {
      role: 'user',
      content: `${promptFinal}\n\nDados completos do aluno em JSON:\n${JSON.stringify(alunoContexto, null, 2)}`
    }
  ];
}

// --- Rotas ---

// Página inicial
router.get('/', ensureAuth, checkPermission('roles:1,9'), (req, res) => {
  res.render('alunos/index', {
    user: req.session.user,
    pageBasePath: '/alunos',
    entityLabel: 'Aluno',
    entityLabelPlural: 'Alunos',
    pageTitle: 'Alunos',
    defaultAnalysisPrompt: DEFAULT_ANALYSIS_PROMPT
  });
});

// Busca por nome (sob demanda)
router.get('/buscar', ensureAuth, checkPermission('roles:1,9'), async (req, res) => {
  const nome = String(req.query.nome || '').trim();
  if (!nome) return res.json([]);
  const [rows] = await pool.query(
    'SELECT cod, nome, foto FROM usuario WHERE perfildousuario = ? AND nome LIKE ? ORDER BY nome ASC LIMIT 100',
    [1, `%${nome}%`]
  );
  res.json(rows);
});

// Detalhes completos para modal de visualização
router.get('/:id/detalhes', ensureAuth, checkPermission('roles:1,9'), async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM usuario WHERE cod = ? AND perfildousuario = ?', [req.params.id, 1]);
  if (!rows.length) return res.status(404).json({ error: 'Registro não encontrado' });
  res.json(rows[0]);
});

router.post('/:id/analisar-foto', ensureAuth, checkPermission('roles:1,9'), async (req, res) => {
  try {
    const alunoId = Number(req.params.id);
    if (!Number.isFinite(alunoId) || alunoId <= 0) {
      return res.status(400).json({ error: 'Identificador do aluno inválido.' });
    }

    const alunoContexto = await buildAlunoAiPayload(alunoId);
    if (!alunoContexto) {
      return res.status(404).json({ error: 'Aluno não encontrado.' });
    }

    const prompt = String(req.body && req.body.prompt ? req.body.prompt : '').trim() || DEFAULT_ANALYSIS_PROMPT;
    const content = await requestOpenRouterChat(buildAlunoAnalysisMessages(prompt, alunoContexto));
    const model = getOpenRouterConfig().model;

    return res.json({
      prompt,
      model,
      content,
      contexto: alunoContexto
    });
  } catch (error) {
    const message = error && error.message ? error.message : 'Falha ao gerar análise do aluno.';
    return res.status(500).json({ error: message });
  }
});

// GET /novo → redireciona para index (formulário é modal)
router.get('/novo', ensureAuth, checkPermission('roles:9'), (req, res) => {
  res.redirect('/alunos');
});

// POST /novo — cadastro completo com upload de foto via AJAX (multipart)
router.post('/novo', ensureAuth, checkPermission('roles:9'), upload.single('foto'), async (req, res) => {
  try {
    const b    = req.body;
    const foto = req.file ? req.file.filename : null;
    const nome = str(b.nome);

    if (!nome) {
      if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
      return res.status(400).json({ ok: false, error: 'Nome do aluno é obrigatório' });
    }

    const vals = [
      int(b.nr_matricula),
      dt(b.dt_nascimento)  || null,
      nome,
      str(b.senha),
      1,                          // perfildousuario sempre 1 para alunos
      foto,
      str(b.sexo),
      int(b.transferido)    ?? 0,
      dt(b.data_transferencia) || null,
      str(b.nome_pai),  str(b.cpf_pai),  str(b.ci_pai),
      str(b.nome_mae),  str(b.cpf_mae),  str(b.ci_mae),
      str(b.endereco),  str(b.bairro),   str(b.cidade),
      normalizePhone(b.telefone1),
      normalizePhone(b.telefone2),
      str(b.email),
      normalizeCep(b.cep),
      str(b.nascimento),
      str(b.estado_civil),
      str(b.nacionalidade),
      str(b.naturalidade),
      str(b.ctps),          str(b.ci),
      str(b.formacao),      str(b.grau_instrucao),
      str(b.cargo),         str(b.saida),      str(b.admissao),
      str(b.cpf_responsavel), str(b.responsavel),
      str(b.ci_responsavel),  str(b.prof_responsavel),
      str(b.numero),        str(b.complemento),
      str(b.raca),
    ];

    await pool.query(
      `INSERT INTO usuario (
        nr_matricula, dt_nascimento, nome, senha, perfildousuario, foto,
        sexo, transferido, data_transferencia,
        nome_pai, cpf_pai, ci_pai,
        nome_mae, cpf_mae, ci_mae,
        endereco, bairro, cidade,
        telefone1, telefone2, email, cep,
        nascimento, estado_civil, nacionalidade, naturalidade,
        ctps, ci, formacao, grau_instrucao,
        cargo, saida, admissao,
        cpf_responsavel, responsavel, ci_responsavel, prof_responsavel,
        numero, complemento, raca
      ) VALUES (${vals.map(() => '?').join(', ')})`,
      vals
    );

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    // Remove arquivo orphão se o INSERT falhou
    if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
    return res.status(500).json({ ok: false, error: 'Erro ao cadastrar aluno' });
  }
});

// POST /:id/editar-modal — edição completa via modal (AJAX + multipart)
router.post('/:id/editar-modal', ensureAuth, checkPermission('roles:9'), upload.single('foto'), async (req, res) => {
  try {
    const b = req.body;
    const [rows] = await pool.query(
      'SELECT cod, foto, senha FROM usuario WHERE cod = ? AND perfildousuario = ?',
      [req.params.id, 1]
    );

    if (!rows.length) {
      if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
      return res.status(404).json({ ok: false, error: 'Registro não encontrado' });
    }

    const atual = rows[0];
    const nome = str(b.nome);
    if (!nome) {
      if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
      return res.status(400).json({ ok: false, error: 'Nome do aluno é obrigatório' });
    }

    const novaFoto = req.file ? req.file.filename : (atual.foto || null);
    const novaSenha = str(b.senha) || atual.senha || null;

    const vals = [
      int(b.nr_matricula),
      dt(b.dt_nascimento) || null,
      nome,
      novaSenha,
      novaFoto,
      str(b.sexo),
      int(b.transferido) ?? 0,
      dt(b.data_transferencia) || null,
      str(b.nome_pai), str(b.cpf_pai), str(b.ci_pai),
      str(b.nome_mae), str(b.cpf_mae), str(b.ci_mae),
      str(b.endereco), str(b.bairro), str(b.cidade),
      normalizePhone(b.telefone1),
      normalizePhone(b.telefone2),
      str(b.email),
      normalizeCep(b.cep),
      str(b.nascimento),
      str(b.estado_civil),
      str(b.nacionalidade),
      str(b.naturalidade),
      str(b.ctps), str(b.ci),
      str(b.formacao), str(b.grau_instrucao),
      str(b.cargo), str(b.saida), str(b.admissao),
      str(b.cpf_responsavel), str(b.responsavel),
      str(b.ci_responsavel), str(b.prof_responsavel),
      str(b.numero), str(b.complemento),
      str(b.raca),
      req.params.id,
    ];

    await pool.query(
      `UPDATE usuario SET
        nr_matricula = ?,
        dt_nascimento = ?,
        nome = ?,
        senha = ?,
        foto = ?,
        sexo = ?,
        transferido = ?,
        data_transferencia = ?,
        nome_pai = ?, cpf_pai = ?, ci_pai = ?,
        nome_mae = ?, cpf_mae = ?, ci_mae = ?,
        endereco = ?, bairro = ?, cidade = ?,
        telefone1 = ?, telefone2 = ?, email = ?, cep = ?,
        nascimento = ?, estado_civil = ?, nacionalidade = ?, naturalidade = ?,
        ctps = ?, ci = ?, formacao = ?, grau_instrucao = ?,
        cargo = ?, saida = ?, admissao = ?,
        cpf_responsavel = ?, responsavel = ?, ci_responsavel = ?, prof_responsavel = ?,
        numero = ?, complemento = ?, raca = ?
      WHERE cod = ? AND perfildousuario = 1`,
      vals
    );

    if (req.file && atual.foto && atual.foto !== novaFoto) {
      const oldPath = path.resolve(FOTOS_DIR, atual.foto);
      try {
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      } catch (_) {}
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
    return res.status(500).json({ ok: false, error: 'Erro ao atualizar aluno' });
  }
});

// Visualizar
router.get('/:id', ensureAuth, checkPermission('roles:1,9'), async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM usuario WHERE cod = ?', [req.params.id]);
  res.render('alunos/view', { aluno: rows[0], user: req.session.user });
});

// Editar form
router.get('/:id/editar', ensureAuth, checkPermission('roles:9'), async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM usuario WHERE cod = ?', [req.params.id]);
  res.render('alunos/form', { aluno: rows[0], user: req.session.user });
});

// Atualizar
router.post('/:id/editar', ensureAuth, checkPermission('roles:9'), async (req, res) => {
  const { nome, email, senha } = req.body;
  await pool.query('UPDATE usuario SET nome = ?, email = ?, senha = ? WHERE cod = ?', [nome, email, senha || '', req.params.id]);
  res.redirect('/alunos');
});

// Excluir
router.post('/:id/excluir', ensureAuth, checkPermission('roles:9'), async (req, res) => {
  const isAjax = req.headers['x-requested-with'] === 'XMLHttpRequest' || req.accepts(['html', 'json']) === 'json';
  const [rows] = await pool.query('SELECT cod FROM usuario WHERE cod = ?', [req.params.id]);
  if (!rows.length) {
    return isAjax ? res.status(404).json({ ok: false, error: 'Registro não encontrado' }) : res.status(404).send('Registro não encontrado');
  }
  await pool.query('DELETE FROM usuario WHERE cod = ?', [req.params.id]);
  if (isAjax) return res.json({ ok: true });
  res.redirect('/alunos');
});

module.exports = router;

