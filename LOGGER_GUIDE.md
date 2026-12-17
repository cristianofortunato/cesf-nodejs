/**
 * Guia de uso do Logger Winston com Loki
 * 
 * O logger está configurado para capturar logs localmente (arquivos)
 * e enviar para o Loki/Grafana via HTTP.
 * 
 * Importação:
 * const logger = require('./config/logger');
 * 
 * Níveis de log disponíveis:
 * - logger.error()   : Erros e exceções
 * - logger.warn()    : Avisos
 * - logger.info()    : Informações gerais
 * - logger.debug()   : Informações de debug (apenas em dev)
 * 
 * Exemplos de uso:
 */

const logger = require('./config/logger');

// Exemplo 1: Log simples
logger.info('Aplicação iniciada');

// Exemplo 2: Log com contexto/metadados
logger.info('Usuário fez login', {
  userId: 123,
  email: 'user@example.com',
  ip: '192.168.1.1'
});

// Exemplo 3: Log de erro
logger.error('Falha ao conectar com banco de dados', {
  error: 'Connection timeout',
  database: 'escola',
  host: 'localhost'
});

// Exemplo 4: Log de erro com stack trace
try {
  throw new Error('Algo deu errado');
} catch (err) {
  logger.error('Operação falhou', {
    error: err.message,
    stack: err.stack
  });
}

// Exemplo 5: Log customizado em controllers/rotas
/*
const express = require('express');
const router = express.Router();
const logger = require('../config/logger');

router.get('/users/:id', (req, res) => {
  try {
    logger.info('Buscando usuário', {
      userId: req.params.id
    });
    
    // Sua lógica aqui
    const user = { id: req.params.id, name: 'John' };
    
    logger.info('Usuário encontrado', {
      userId: user.id,
      timestamp: new Date()
    });
    
    res.json(user);
  } catch (error) {
    logger.error('Erro ao buscar usuário', {
      userId: req.params.id,
      error: error.message,
      stack: error.stack
    });
    res.status(500).json({ error: 'Internal Server Error' });
  }
});
*/

/* 
Visualizando logs no Grafana:
1. Acesse: http://192.168.3.3:3000 (Grafana)
2. Vá para: Explore -> Loki
3. Use queries LogQL:
   - {app="cesf-nodejs"} - Todos os logs
   - {app="cesf-nodejs", level="error"} - Apenas erros
   - {app="cesf-nodejs"} | json | level="warn" - Avisos
   
Configuração do Loki está em:
- .env: LOKI_URL=http://192.168.3.3:3100/loki/api/v1/push
- config/logger.js: Configuração completa do Winston
*/

module.exports = logger;
