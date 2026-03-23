const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const bcrypt = require('bcryptjs');

// Página de login
router.get('/login', (req, res) => {
  res.render('login', { error: null });
});

// Processa login usando tabela `usuario`.
// O campo de login (`username` do form) pode ser o `cod` ou o `nome`.
// O campo de senha é `senha` na tabela. Aceitamos hash bcrypt ou valor claro.
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const sql = 'SELECT cod, nome, senha, perfildousuario, foto FROM usuario WHERE nome = ? OR cod = ? LIMIT 1';
    const [rows] = await pool.query(sql, [username, username]);
    const user = rows[0];
    if (!user) return res.render('login', { error: 'Usuário ou senha inválidos' });

    let valid = false;
    const stored = user.senha || '';
    try {
      valid = await bcrypt.compare(password, stored);
    } catch (e) {
      valid = false;
    }
    // fallback para comparação direta (caso senha esteja em texto claro no banco)
    if (!valid) valid = (password === stored);

    if (!valid) return res.render('login', { error: 'Usuário ou senha inválidos' });

    req.session.user = {
      id: user.cod,
      username: user.nome,
      foto: user.foto || '',
      perfildousuario: user.perfildousuario,
      perfil: String(user.perfildousuario) // compatibilidade com middleware anterior
    };

    return res.redirect('/');
  } catch (err) {
    console.error(err);
    return res.render('login', { error: 'Erro no servidor' });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

module.exports = router;
