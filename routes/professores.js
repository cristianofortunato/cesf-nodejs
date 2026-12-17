const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const FOTOS_DIR = path.resolve(__dirname, '../storage/private/fotos');
if (!fs.existsSync(FOTOS_DIR)) fs.mkdirSync(FOTOS_DIR, { recursive: true });

const fotoStorage = multer.diskStorage({
	destination: (req, file, cb) => cb(null, FOTOS_DIR),
	filename: (req, file, cb) => {
		const ext = path.extname(file.originalname).toLowerCase();
		cb(null, `professor_${Date.now()}_${Math.floor(Math.random() * 1e5)}${ext}`);
	}
});

const upload = multer({
	storage: fotoStorage,
	limits: { fileSize: 5 * 1024 * 1024 },
	fileFilter: (req, file, cb) => {
		const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
		if (allowed.includes(path.extname(file.originalname).toLowerCase())) return cb(null, true);
		cb(new Error('Tipo de arquivo nao suportado. Use JPG, PNG, GIF ou WebP.'));
	}
});

function normalizePhone(v) {
	if (!v) return null;
	const digits = String(v).replace(/\D/g, '');
	if (!digits) return null;
	if (digits.length === 9) return `(21) ${digits.slice(0, 5)}-${digits.slice(5)}`;
	if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
	if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
	return digits;
}

function normalizeCep(v) {
	const digits = String(v ?? '').replace(/\D/g, '').slice(0, 8);
	return digits || null;
}

function str(v) { const s = String(v ?? '').trim(); return s || null; }
function int(v) { const n = parseInt(v, 10); return isNaN(n) ? null : n; }
function dt(v) { const s = String(v ?? '').trim(); return s || null; }
function nonStudentProfile(v) {
	const p = int(v);
	if (!p || p === 1) return 2;
	return p;
}

router.get('/', ensureAuth, checkPermission('roles:2,9'), (req, res) => {
	res.render('alunos/index', {
		user: req.session.user,
		pageBasePath: '/professores',
		entityLabel: 'Professor',
		entityLabelPlural: 'Professores',
		pageTitle: 'Professores'
	});
});

router.get('/buscar', ensureAuth, checkPermission('roles:2,9'), async (req, res) => {
	const nome = String(req.query.nome || '').trim();
	if (!nome) return res.json([]);
	const [rows] = await pool.query(
		'SELECT cod, nome, foto FROM usuario WHERE perfildousuario <> ? AND nome LIKE ? ORDER BY nome ASC LIMIT 100',
		[1, `%${nome}%`]
	);
	res.json(rows);
});

router.get('/:id/detalhes', ensureAuth, checkPermission('roles:2,9'), async (req, res) => {
	const [rows] = await pool.query('SELECT * FROM usuario WHERE cod = ? AND perfildousuario <> ?', [req.params.id, 1]);
	if (!rows.length) return res.status(404).json({ error: 'Registro nao encontrado' });
	res.json(rows[0]);
});

router.get('/novo', ensureAuth, checkPermission('roles:9'), (req, res) => {
	res.redirect('/professores');
});

router.post('/novo', ensureAuth, checkPermission('roles:9'), upload.single('foto'), async (req, res) => {
	try {
		const b = req.body;
		const foto = req.file ? req.file.filename : null;
		const nome = str(b.nome);
		const perfil = nonStudentProfile(b.perfildousuario);
		if (!nome) {
			if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
			return res.status(400).json({ ok: false, error: 'Nome do professor e obrigatorio' });
		}

		const vals = [
			int(b.nr_matricula), dt(b.dt_nascimento) || null, nome, str(b.senha), perfil, foto,
			str(b.sexo), int(b.transferido) ?? 0,
			str(b.nome_pai), str(b.cpf_pai), str(b.ci_pai),
			str(b.nome_mae), str(b.cpf_mae), str(b.ci_mae),
			str(b.endereco), str(b.bairro), str(b.cidade),
			normalizePhone(b.telefone1), normalizePhone(b.telefone2), str(b.email), normalizeCep(b.cep),
			str(b.nascimento), str(b.estado_civil), str(b.nacionalidade), str(b.naturalidade),
			str(b.ctps), str(b.ci), str(b.formacao), str(b.grau_instrucao),
			str(b.cargo), str(b.saida), str(b.admissao),
			str(b.cpf_responsavel), str(b.responsavel), str(b.ci_responsavel), str(b.prof_responsavel),
			str(b.numero), str(b.complemento), str(b.raca),
		];

		await pool.query(
			`INSERT INTO usuario (
				nr_matricula, dt_nascimento, nome, senha, perfildousuario, foto,
				sexo, transferido,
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
		if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
		return res.status(500).json({ ok: false, error: 'Erro ao cadastrar professor' });
	}
});

router.post('/:id/editar-modal', ensureAuth, checkPermission('roles:9'), upload.single('foto'), async (req, res) => {
	try {
		const b = req.body;
		const [rows] = await pool.query('SELECT cod, foto, senha FROM usuario WHERE cod = ? AND perfildousuario <> ?', [req.params.id, 1]);
		if (!rows.length) {
			if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
			return res.status(404).json({ ok: false, error: 'Registro nao encontrado' });
		}

		const atual = rows[0];
		const nome = str(b.nome);
		const perfil = nonStudentProfile(b.perfildousuario);
		if (!nome) {
			if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
			return res.status(400).json({ ok: false, error: 'Nome do professor e obrigatorio' });
		}

		const novaFoto = req.file ? req.file.filename : (atual.foto || null);
		const novaSenha = str(b.senha) || atual.senha || null;

		const vals = [
			int(b.nr_matricula), dt(b.dt_nascimento) || null, nome, novaSenha, perfil, novaFoto,
			str(b.sexo), int(b.transferido) ?? 0,
			str(b.nome_pai), str(b.cpf_pai), str(b.ci_pai),
			str(b.nome_mae), str(b.cpf_mae), str(b.ci_mae),
			str(b.endereco), str(b.bairro), str(b.cidade),
			normalizePhone(b.telefone1), normalizePhone(b.telefone2), str(b.email), normalizeCep(b.cep),
			str(b.nascimento), str(b.estado_civil), str(b.nacionalidade), str(b.naturalidade),
			str(b.ctps), str(b.ci), str(b.formacao), str(b.grau_instrucao),
			str(b.cargo), str(b.saida), str(b.admissao),
			str(b.cpf_responsavel), str(b.responsavel), str(b.ci_responsavel), str(b.prof_responsavel),
			str(b.numero), str(b.complemento), str(b.raca), req.params.id,
		];

		await pool.query(
			`UPDATE usuario SET
				nr_matricula = ?, dt_nascimento = ?, nome = ?, senha = ?, perfildousuario = ?, foto = ?,
				sexo = ?, transferido = ?,
				nome_pai = ?, cpf_pai = ?, ci_pai = ?,
				nome_mae = ?, cpf_mae = ?, ci_mae = ?,
				endereco = ?, bairro = ?, cidade = ?,
				telefone1 = ?, telefone2 = ?, email = ?, cep = ?,
				nascimento = ?, estado_civil = ?, nacionalidade = ?, naturalidade = ?,
				ctps = ?, ci = ?, formacao = ?, grau_instrucao = ?,
				cargo = ?, saida = ?, admissao = ?,
				cpf_responsavel = ?, responsavel = ?, ci_responsavel = ?, prof_responsavel = ?,
				numero = ?, complemento = ?, raca = ?
			WHERE cod = ? AND perfildousuario <> 1`,
			vals
		);

		if (req.file && atual.foto && atual.foto !== novaFoto) {
			const oldPath = path.resolve(FOTOS_DIR, atual.foto);
			try { if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath); } catch (_) {}
		}

		return res.json({ ok: true });
	} catch (err) {
		console.error(err);
		if (req.file) { try { fs.unlinkSync(req.file.path); } catch (_) {} }
		return res.status(500).json({ ok: false, error: 'Erro ao atualizar professor' });
	}
});

router.post('/:id/excluir', ensureAuth, checkPermission('roles:9'), async (req, res) => {
	const isAjax = req.headers['x-requested-with'] === 'XMLHttpRequest' || req.accepts(['html', 'json']) === 'json';
	const [rows] = await pool.query('SELECT cod FROM usuario WHERE cod = ? AND perfildousuario <> ?', [req.params.id, 1]);
	if (!rows.length) {
		return isAjax ? res.status(404).json({ ok: false, error: 'Registro nao encontrado' }) : res.status(404).send('Registro nao encontrado');
	}
	await pool.query('DELETE FROM usuario WHERE cod = ? AND perfildousuario <> ?', [req.params.id, 1]);
	if (isAjax) return res.json({ ok: true });
	res.redirect('/professores');
});

module.exports = router;
