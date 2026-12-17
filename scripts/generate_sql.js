/*
  Script para gerar SQL CREATE TABLE a partir do schema.json
  Uso: node scripts/generate_sql.js > create_tables.sql
*/

const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, '../generated/schema.json');
const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));

function mapDataType(col) {
  const baseType = col.DATA_TYPE.toLowerCase();
  
  switch (baseType) {
    case 'varchar':
      return `VARCHAR(${col.CHARACTER_MAXIMUM_LENGTH || 255})`;
    case 'int':
      return 'INT';
    case 'datetime':
      return 'DATETIME';
    case 'text':
      return 'TEXT';
    case 'decimal':
      return `DECIMAL(${col.NUMERIC_PRECISION || 10},${col.NUMERIC_SCALE || 2})`;
    case 'double':
      return 'DOUBLE';
    case 'bigint':
      return 'BIGINT';
    case 'smallint':
      return 'SMALLINT';
    case 'tinyint':
      return 'TINYINT';
    case 'float':
      return 'FLOAT';
    case 'date':
      return 'DATE';
    case 'time':
      return 'TIME';
    case 'timestamp':
      return 'TIMESTAMP';
    case 'blob':
      return 'BLOB';
    case 'longtext':
      return 'LONGTEXT';
    default:
      return baseType.toUpperCase();
  }
}

function generateCreateTable(tableName, columns) {
  const lines = [`CREATE TABLE IF NOT EXISTS \`${tableName}\` (`];
  
  const colDefs = columns.map((col, idx) => {
    let def = `  \`${col.COLUMN_NAME}\` ${mapDataType(col)}`;
    
    if (col.IS_NULLABLE === 'NO') {
      def += ' NOT NULL';
    }
    
    if (col.COLUMN_DEFAULT !== null && col.COLUMN_DEFAULT !== undefined && col.COLUMN_DEFAULT !== '') {
      def += ` DEFAULT '${col.COLUMN_DEFAULT}'`;
    }
    
    if (col.EXTRA && col.EXTRA.includes('auto_increment')) {
      def += ' AUTO_INCREMENT';
    }
    
    return def;
  });
  
  // Find primary key
  const pkCol = columns.find(c => c.COLUMN_KEY === 'PRI');
  if (pkCol) {
    colDefs.push(`  PRIMARY KEY (\`${pkCol.COLUMN_NAME}\`)`);
  }
  
  // Find unique keys
  const uniqueCols = columns.filter(c => c.COLUMN_KEY === 'UNI');
  uniqueCols.forEach(col => {
    colDefs.push(`  UNIQUE KEY \`${col.COLUMN_NAME}\` (\`${col.COLUMN_NAME}\`)`);
  });
  
  // Find indexed columns
  const indexedCols = columns.filter(c => c.COLUMN_KEY === 'MUL');
  indexedCols.forEach(col => {
    colDefs.push(`  KEY \`${col.COLUMN_NAME}\` (\`${col.COLUMN_NAME}\`)`);
  });
  
  lines.push(colDefs.join(',\n'));
  lines.push(') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;');
  
  return lines.join('\n');
}

// Generate SQL for all tables
console.log('-- Database schema SQL generated from schema.json');
console.log('-- Auto-generated on: ' + new Date().toISOString());
console.log('-- Use: mysql -h HOST -u USER -p DATABASE < create_tables.sql\n');

Object.keys(schema).sort().forEach(tableName => {
  console.log(generateCreateTable(tableName, schema[tableName].columns));
  console.log();
});
