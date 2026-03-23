const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

// Página inicial: não carrega lista para evitar carga excessiva na abertura
router.get('/', ensureAuth, checkPermission('roles:1,9'), async (req, res) => {
  res.render('alunos/index', { user: req.session.user });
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

// Form criar
// Form criar (opcional: cria um `usuario` com perfildousuario = 1)
router.get('/novo', ensureAuth, checkPermission('roles:9'), (req, res) => {
  res.render('alunos/form', { aluno: {}, user: req.session.user });
});

// Criar
router.post('/novo', ensureAuth, checkPermission('roles:9'), async (req, res) => {
  const { nome, email, senha } = req.body;
  // cria usuário com perfil de aluno (1)
  await pool.query('INSERT INTO usuario (nome, email, senha, perfildousuario) VALUES (?, ?, ?, ?)', [nome, email, senha || '', 1]);
  res.redirect('/alunos');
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

// Excluir (com validação no front-end; aqui servidor também valida existência)
router.post('/:id/excluir', ensureAuth, checkPermission('roles:9'), async (req, res) => {
  // validação servidor: verificar existência
  const [rows] = await pool.query('SELECT cod FROM usuario WHERE cod = ?', [req.params.id]);
  if (!rows.length) return res.status(404).send('Registro não encontrado');
  await pool.query('DELETE FROM usuario WHERE cod = ?', [req.params.id]);
  res.redirect('/alunos');
});

module.exports = router;
