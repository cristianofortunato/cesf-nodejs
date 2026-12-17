const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

function getConfigValue(name, fallback) {
  const value = process.env[name];
  if (typeof value === 'string' && value.trim()) return value.trim();

  if (isProduction && typeof fallback === 'undefined') {
    throw new Error(`Variavel obrigatoria nao definida: ${name}`);
  }

  return fallback;
}

const dbConfig = {
  host: getConfigValue('DB_HOST', '192.168.3.3'),
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
  user: getConfigValue('DB_USER', 'root'),
  password: getConfigValue('DB_PASSWORD', 'root'),
  database: getConfigValue('DB_NAME', isProduction ? undefined : 'escola'),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

const pool = mysql.createPool(dbConfig);

pool.verifyDatabase = async function verifyDatabase() {
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS total
       FROM information_schema.tables
      WHERE table_schema = ?
        AND table_name = 'usuario'`,
    [dbConfig.database]
  );

  if (!rows[0] || Number(rows[0].total) === 0) {
    throw new Error(
      `Tabela 'usuario' nao encontrada no schema '${dbConfig.database}'. Revise DB_NAME, DB_HOST e as credenciais do container.`
    );
  }

  return {
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    user: dbConfig.user
  };
};

module.exports = pool;
