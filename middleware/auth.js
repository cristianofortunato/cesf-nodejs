const logger = require('../config/logger');

// Autenticação por sessão
module.exports = function ensureAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    logger.debug('Senha de autenticação validada com sucesso', {
      userId: req.session.user.id,
      path: req.path
    });
    return next();
  }
  
  logger.warn('Acesso não autenticado', {
    path: req.path,
    ip: req.ip,
    method: req.method
  });
  
  return res.redirect('/login');
};
