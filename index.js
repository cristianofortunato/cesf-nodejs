const express = require('express');
const session = require('express-session');
const path = require('path');
const dotenv = require('dotenv');
const pool = require('./config/db');

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'secret',
  resave: false,
  saveUninitialized: false,
}));

// Compatibilidade com sessões antigas: garante que `foto` exista em req.session.user.
app.use(async (req, res, next) => {
  const user = req.session && req.session.user;
  if (!user || typeof user.foto !== 'undefined') return next();

  try {
    const [rows] = await pool.query('SELECT foto FROM usuario WHERE cod = ? LIMIT 1', [user.id]);
    req.session.user.foto = (rows[0] && rows[0].foto) ? rows[0].foto : '';
  } catch (err) {
    // Em caso de falha, mantém fluxo normal e apenas usa fallback de avatar.
    req.session.user.foto = '';
  }

  return next();
});

// Rotas
const authRoutes = require('./routes/auth');
app.use('/', authRoutes);

// Carrega rotas automaticamente
const fs = require('fs');
fs.readdirSync(path.join(__dirname, 'routes')).forEach(file => {
  if(file === 'auth.js') return;
  const routePath = './routes/' + file;
  const route = require(routePath);
  const mount = '/' + file.replace('.js','');
  app.use(mount, route);
});

app.get('/', async (req, res) => {
  if (!req.session || !req.session.user) return res.redirect('/login');

  const enrollmentSql = `
    SELECT ano, total_alunos
    FROM (
      SELECT ano, COUNT(DISTINCT cd_aluno) AS total_alunos
      FROM turma_ano
      WHERE ano IS NOT NULL
      GROUP BY ano
      ORDER BY ano DESC
      LIMIT 3
    ) ultimos_anos
    ORDER BY ano ASC
  `;

  const classComparisonSql = `
    SELECT
      ta.ano,
      CONCAT_WS(' - ', t.numero, t.serie, t.curso) AS turma_label,
      COUNT(DISTINCT ta.cd_aluno) AS total_alunos
    FROM turma_ano ta
    INNER JOIN turma t ON t.cd_turma = ta.cd_turma
    INNER JOIN (
      SELECT ano
      FROM (
        SELECT ano
        FROM turma_ano
        WHERE ano IS NOT NULL
        GROUP BY ano
        ORDER BY ano DESC
        LIMIT 3
      ) ultimos_anos
    ) anos_recentes ON anos_recentes.ano = ta.ano
    GROUP BY ta.ano, t.numero, t.serie, t.curso
    ORDER BY t.serie ASC, t.numero ASC, t.curso ASC, ta.ano ASC
  `;

  let connection;

  try {
    connection = await pool.getConnection();

    const [chartData] = await connection.query(enrollmentSql);

    let classComparisonData = [];
    try {
      const [classRows] = await connection.query(classComparisonSql);
      classComparisonData = classRows;
    } catch (error) {
      console.error('Erro ao consultar gráfico por turma:', error.message);
    }

    res.render('index', {
      user: req.session.user,
      chartData,
      classComparisonData
    });
  } catch (error) {
    console.error('Erro ao consultar dados da dashboard:', error.message);
    res.render('index', {
      user: req.session.user,
      chartData: [],
      classComparisonData: []
    });
  } finally {
    if (connection) connection.release();
  }
});

app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
