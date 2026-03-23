const pool = require('../config/db');

function toInt(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

async function fetchDuplicateGroups(connection) {
  const [rows] = await connection.query(`
    SELECT
      ano,
      cd_aluno,
      COUNT(*) AS total_registros,
      MIN(cod) AS registro_mantido,
      GROUP_CONCAT(cod ORDER BY cod) AS registros
    FROM turma_ano
    WHERE ano IS NOT NULL AND cd_aluno IS NOT NULL
    GROUP BY ano, cd_aluno
    HAVING COUNT(*) > 1
    ORDER BY ano DESC, cd_aluno ASC
  `);

  return rows.map((row) => ({
    ano: toInt(row.ano),
    cd_aluno: toInt(row.cd_aluno),
    totalRegistros: toInt(row.total_registros),
    registroMantido: toInt(row.registro_mantido),
    registros: String(row.registros || '')
      .split(',')
      .map((item) => toInt(item))
      .filter((item) => item !== null)
  }));
}

async function ensureUniqueIndex(connection) {
  const [indexes] = await connection.query(`
    SHOW INDEX FROM turma_ano
    WHERE Key_name = 'uniq_turma_ano_cd_aluno_ano'
  `);

  if (indexes.length) {
    console.log('Indice uniq_turma_ano_cd_aluno_ano ja existe.');
    return;
  }

  await connection.query(`
    ALTER TABLE turma_ano
    ADD UNIQUE INDEX uniq_turma_ano_cd_aluno_ano (cd_aluno, ano)
  `);
  console.log('Indice uniq_turma_ano_cd_aluno_ano criado.');
}

async function main() {
  const apply = process.argv.includes('--apply');
  let connection;

  try {
    connection = await pool.getConnection();
    const duplicates = await fetchDuplicateGroups(connection);

    console.log(`Duplicidades encontradas: ${duplicates.length}`);
    if (duplicates.length) {
      console.table(
        duplicates.map((item) => ({
          ano: item.ano,
          cd_aluno: item.cd_aluno,
          total_registros: item.totalRegistros,
          manter: item.registroMantido,
          remover: item.registros.filter((cod) => cod !== item.registroMantido).join(', ')
        }))
      );
    }

    if (!apply) {
      console.log('Modo dry-run. Nenhuma alteracao foi aplicada. Use --apply para limpar e criar o indice unico.');
      return;
    }

    await connection.beginTransaction();

    for (const duplicate of duplicates) {
      const idsToDelete = duplicate.registros.filter((cod) => cod !== duplicate.registroMantido);
      if (!idsToDelete.length) continue;
      await connection.query('DELETE FROM turma_ano WHERE cod IN (?)', [idsToDelete]);
    }

    await ensureUniqueIndex(connection);
    await connection.commit();
    console.log('Duplicidades removidas e regra de unicidade aplicada com sucesso.');
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Falha ao sanear turma_ano:', error.message);
    process.exitCode = 1;
  } finally {
    if (connection) connection.release();
    await pool.end();
  }
}

main();
