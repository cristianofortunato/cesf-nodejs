#!/usr/bin/env node

/*
  Script para executar create_tables.sql no banco MySQL
  Uso: node scripts/setup_database.js
*/

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function setupDatabase() {
  const host = process.env.DB_HOST || '192.168.3.3';
  const port = process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306;
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || 'root';
  const database = process.env.DB_NAME || 'escola';

  console.log(`\n📊 Conectando ao MySQL em ${host}:${port}...`);
  console.log(`   Database: ${database}`);
  console.log(`   User: ${user}\n`);

  let conn;
  try {
    // Conectar sem banco de dados para criar/verificar
    conn = await mysql.createConnection({
      host,
      port,
      user,
      password,
      multipleStatements: true,
      namedPlaceholders: true
    });

    // Criar banco se não existir
    console.log(`✓ Criando database '${database}' se não existir...`);
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);

    // Ler SQL
    const sqlPath = path.join(__dirname, 'create_tables.sql');
    if (!fs.existsSync(sqlPath)) {
      throw new Error(`❌ Arquivo SQL não encontrado: ${sqlPath}\nExecute primeiro: node scripts/generate_sql.js`);
    }

    const sql = fs.readFileSync(sqlPath, 'utf8');
    console.log(`✓ Lido arquivo SQL (${sql.length} bytes)`);

    // Criar nova conexão com o banco selecionado
    await conn.end();
    conn = await mysql.createConnection({
      host,
      port,
      user,
      password,
      database,
      multipleStatements: true,
      namedPlaceholders: true
    });

    // Executar SQL
    console.log(`✓ Executando create_tables.sql...\n`);
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--'));

    for (const stmt of statements) {
      if (stmt) {
        try {
          const result = await conn.query(stmt + ';');
          const tableName = stmt.match(/CREATE TABLE IF NOT EXISTS `(\w+)`/)?.[1];
          console.log(`  ✓ ${tableName || 'Command'} - OK`);
        } catch (err) {
          console.error(`  ❌ Erro ao executar: ${stmt.substring(0, 50)}...`);
          console.error(`     ${err.message}`);
        }
      }
    }

    // Verificar se usuario foi criada
    console.log(`\n✓ Verificando tabelas...`);
    const [tables] = await conn.query(
      `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`,
      [database]
    );

    console.log(`\n📋 Tabelas criadas (${tables.length}):`);
    tables.forEach(t => {
      const icon = t.TABLE_NAME === 'usuario' ? '✅' : '  ';
      console.log(`   ${icon} ${t.TABLE_NAME}`);
    });

    const usuarioExists = tables.some(t => t.TABLE_NAME === 'usuario');
    if (!usuarioExists) {
      throw new Error('❌ Tabela usuario não foi criada!');
    }

    console.log(`\n✅ Database setup concluído com sucesso!`);
    console.log(`\n💡 Próximos passos:`);
    console.log(`   1. Verifique os dados em sua aplicação`);
    console.log(`   2. Execute: npm start (ou npm run dev)`);
    console.log(`   3. Acesse: http://localhost:3000`);

    await conn.end();

  } catch (error) {
    console.error('\n❌ Erro durante setup:', error.message);
    if (error.code === 'PROTOCOL_CONNECTION_LOST') {
      console.error('   → Conexão perdida com MySQL');
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('   → Acesso negado. Verifique credenciais (DB_USER, DB_PASSWORD)');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.error(`   → Database '${database}' não existe e não pode ser criada`);
    }
    process.exit(1);
  }
}

setupDatabase();
