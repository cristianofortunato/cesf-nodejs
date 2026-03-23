/*
  Script de introspecção do banco MySQL.
  - Usa variáveis de ambiente em .env
  - Gera arquivos em ./generated:
    - schema.json (descrição completa)
    - queries/<table>.js (exports com CRUD SQL)

  Como usar:
    cp .env.example .env -> ajustar
    node scripts/introspect_db.js
*/

const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const path = require('path');
require('dotenv').config();

async function ensureDir(dir){
  await fs.mkdir(dir, { recursive: true });
}

function colsToInsert(cols){
  const nonAuto = cols.filter(c => !c.EXTRA.includes('auto_increment'));
  const names = nonAuto.map(c => c.COLUMN_NAME);
  const placeholders = names.map(_ => '?');
  return { names, placeholders };
}

function colsToUpdate(cols, pk){
  const nonPk = cols.filter(c => c.COLUMN_NAME !== pk && !c.EXTRA.includes('auto_increment'));
  const sets = nonPk.map(c => `${c.COLUMN_NAME} = ?`);
  return sets;
}

async function run(){
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306;
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME;
  if(!database){
    console.error('Defina DB_NAME no .env');
    process.exit(1);
  }

  const conn = await mysql.createConnection({ host, port, user, password, database });

  const [tables] = await conn.execute(
    `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
    [database]
  );

  const outDir = path.join(process.cwd(), 'generated');
  const queriesDir = path.join(outDir, 'queries');
  await ensureDir(queriesDir);

  const schema = {};

  for(const t of tables){
    const table = t.TABLE_NAME;
    const [cols] = await conn.execute(
      `SELECT * FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION`,
      [database, table]
    );

    const [pkRows] = await conn.execute(
      `SELECT COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = 'PRIMARY'`,
      [database, table]
    );
    const pk = pkRows.length ? pkRows[0].COLUMN_NAME : null;

    schema[table] = { columns: cols, primaryKey: pk };

    // gerar queries (usar concatenação para evitar conflitos com template literals)
    const selectAll = 'SELECT * FROM `' + table + '`;';
    const selectById = pk ? ('SELECT * FROM `' + table + '` WHERE `' + pk + '` = ?;') : null;

    const insertParts = colsToInsert(cols);
    const insertCols = insertParts.names.map(n => '`' + n + '`').join(', ');
    const insertSql = 'INSERT INTO `' + table + '` (' + insertCols + ') VALUES (' + insertParts.placeholders.join(', ') + ');';

    const updateSets = pk ? colsToUpdate(cols, pk) : [];
    const updateSql = pk ? ('UPDATE `' + table + '` SET ' + updateSets.join(', ') + ' WHERE `' + pk + '` = ?;') : null;

    const deleteSql = pk ? ('DELETE FROM `' + table + '` WHERE `' + pk + '` = ?;') : null;

    // escrever arquivo JS com queries
    const fileContent = `// Queries geradas automaticamente para tabela: ${table}\nmodule.exports = {\n  table: '${table}',\n  primaryKey: ${pk ? `'${pk}'` : null},\n  selectAll: ${JSON.stringify(selectAll)},\n  selectById: ${JSON.stringify(selectById)},\n  insert: ${JSON.stringify(insertSql)},\n  update: ${JSON.stringify(updateSql)},\n  delete: ${JSON.stringify(deleteSql)}\n};\n`;

    await fs.writeFile(path.join(queriesDir, `${table}.js`), fileContent, 'utf8');
  }

  // salvar schema
  await fs.writeFile(path.join(outDir, 'schema.json'), JSON.stringify(schema, null, 2), 'utf8');
  console.log('Introspecção concluída. Arquivos gerados em ./generated');
  await conn.end();
}

run().catch(err => { console.error(err); process.exit(1); });
