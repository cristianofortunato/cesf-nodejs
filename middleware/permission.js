// Middleware de permissão
// Por enquanto valida que `req.session.user.perfildousuario === 9`.
// Mantemos o parâmetro `requiredKey` para futura granularidade, mas atualmente
// apenas o perfil numérico é verificado.
module.exports = function checkPermission(requiredKey) {
  return (req, res, next) => {
    const user = req.session && req.session.user;
    if (!user) return res.redirect('/login');

    // Suporta chamadas como checkPermission('roles:1,9')
    if (typeof requiredKey === 'string' && requiredKey.startsWith('roles:')) {
      const parts = requiredKey.replace('roles:', '').split(',').map(s => Number(s.trim())).filter(Boolean);
      const perfilNum = Number(user.perfildousuario || user.perfil || 0);
      if (parts.includes(perfilNum)) return next();
      return res.status(403).send('Acesso negado');
    }

    // Comportamento padrão: apenas perfildousuario === 9
    const perfilNum = Number(user.perfildousuario || user.perfil || 0);
    if (perfilNum === 9) return next();
    return res.status(403).send('Acesso negado');
  };
};
