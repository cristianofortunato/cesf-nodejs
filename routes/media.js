const express = require('express');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const ensureAuth = require('../middleware/auth');

const PRIVATE_UPLOADS_DIR = path.resolve(__dirname, '..', 'storage', 'private', 'fotos');

router.get('/fotos/:fileName', ensureAuth, (req, res) => {
  const fileName = decodeURIComponent(String(req.params.fileName || '')).trim();
  if (!fileName) return res.status(404).send('Arquivo não informado');

  // Arquivos devem ficar no mesmo diretório, sem subpastas.
  if (fileName.includes('/') || fileName.includes('\\')) {
    return res.status(400).send('Nome de arquivo inválido');
  }

  const safeName = path.basename(fileName);
  const fullPath = path.resolve(PRIVATE_UPLOADS_DIR, safeName);

  if (!fullPath.startsWith(PRIVATE_UPLOADS_DIR + path.sep)) {
    return res.status(403).send('Acesso negado');
  }

  if (!fs.existsSync(fullPath)) {
    return res.status(404).send('Arquivo não encontrado');
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(fullPath);
});

module.exports = router;
