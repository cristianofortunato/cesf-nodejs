const pool = require('../config/db');

module.exports = {
  list: async (req, res) => {
    res.render('professores/index', { user: req.session.user });
  },

  buscar: async (req, res) => {
    try {
      const { nome } = req.query;
      if (!nome || nome.trim().length < 2) return res.json([]);
      const [rows] = await pool.query(
        'SELECT `cod`, `nome`, `foto` FROM `usuario` WHERE perfildousuario IN (2, 9) AND `nome` LIKE ? ORDER BY `nome` ASC LIMIT 50',
        [`%${nome.trim()}%`]
      );
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  detalhes: async (req, res) => {
    try {
      const { id } = req.params;
      const [rows] = await pool.query(
        'SELECT * FROM `usuario` WHERE `cod` = ? AND perfildousuario IN (2, 9)',
        [id]
      );
      if (!rows.length) {
        return res.status(404).json({ error: 'Professor não encontrado' });
      }
      res.json(rows[0]);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
};
