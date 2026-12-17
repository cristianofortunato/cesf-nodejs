#!/usr/bin/env node

/*
  Script para verificar se a conexão com o banco funciona
*/

const pool = require('../config/db.js');

async function test() {
  try {
    console.log('\n🧪 Testando conexão com banco de dados...\n');
    const info = await pool.verifyDatabase();
    
    console.log('✅ Conexão bem-sucedida!');
    console.log(`   Host: ${info.host}`);
    console.log(`   Port: ${info.port}`);
    console.log(`   Database: ${info.database}`);
    console.log(`   User: ${info.user}\n`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Erro:', error.message);
    process.exit(1);
  }
}

test();
