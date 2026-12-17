const express = require('express');
const session = require('express-session');
const path = require('path');
const dotenv = require('dotenv');
const pool = require('./config/db');
const logger = require('./config/logger');
const { ensureFinanceiroSchema } = require('./services/financeiro');

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Middleware de logging de requisições
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logLevel = res.statusCode >= 400 ? 'warn' : 'info';
    logger[logLevel](`${req.method} ${req.path} - ${res.statusCode} - ${duration}ms`, {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration,
      ip: req.ip,
      userId: req.session?.user?.id
    });
  });
  next();
});

app.use(session({
  secret: process.env.SESSION_SECRET || 'secret',
  resave: false,
  saveUninitialized: false,
}));

app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  next();
});

// Compatibilidade com sessões antigas: garante que `foto` exista em req.session.user.
app.use(async (req, res, next) => {
  const user = req.session && req.session.user;
  if (!user || typeof user.foto !== 'undefined') return next();

  try {
    const [rows] = await pool.query('SELECT foto FROM usuario WHERE cod = ? LIMIT 1', [user.id]);
    req.session.user.foto = (rows[0] && rows[0].foto) ? rows[0].foto : '';
  } catch (err) {
    logger.warn('Falha ao carregar foto do usuário', {
      userId: user.id,
      error: err.message
    });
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
const routesDir = path.join(__dirname, 'routes');
fs.readdirSync(routesDir, { withFileTypes: true }).forEach(entry => {
  if (!entry.isFile()) return;
  if (!entry.name.endsWith('.js')) return;
  if (entry.name === 'auth.js') return;

  const routePath = './routes/' + entry.name;
  const route = require(routePath);
  const mount = '/' + entry.name.replace(/\.js$/, '');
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
      logger.error('Erro ao consultar gráfico por turma', {
        error: error.message,
        stack: error.stack
      });
    }

    res.render('index', {
      user: req.session.user,
      chartData,
      classComparisonData
    });
  } catch (error) {
    logger.error('Erro ao consultar dados da dashboard', {
      error: error.message,
      stack: error.stack,
      userId: req.session?.user?.id
    });
    res.render('index', {
      user: req.session.user,
      chartData: [],
      classComparisonData: []
    });
  } finally {
    if (connection) connection.release();
  }
});

// Middleware de tratamento de erros global
app.use((err, req, res, next) => {
  logger.error('Erro não tratado', {
    error: err.message,
    stack: err.stack,
    method: req.method,
    path: req.path,
    userId: req.session?.user?.id
  });

  res.status(err.status || 500).render('error', {
    error: process.env.NODE_ENV === 'production' ? 'Erro interno do servidor' : err.message
  });
});

async function startServer() {
  try {
    const dbInfo = await pool.verifyDatabase();
    await ensureFinanceiroSchema();

    app.listen(port, () => {
      logger.info('Server iniciado com sucesso', {
        port,
        environment: process.env.NODE_ENV || 'development',
        lokiUrl: process.env.LOKI_URL,
        dbHost: dbInfo.host,
        dbPort: dbInfo.port,
        dbName: dbInfo.database,
        dbUser: dbInfo.user,
        mcpHttpPath: '/mcp'
      });
    });
  } catch (error) {
    logger.error('Falha ao validar conexao/schema do banco na inicializacao', {
      error: error.message,
      stack: error.stack,
      dbHost: process.env.DB_HOST,
      dbName: process.env.DB_NAME
    });

    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  process.exit(0);
});

process.on('SIGTERM', async () => {
  process.exit(0);
});

startServer();
