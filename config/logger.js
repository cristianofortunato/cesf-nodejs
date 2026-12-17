const winston = require('winston');
const LokiTransport = require('winston-loki');

const lokiUrl = process.env.LOKI_URL || 'http://localhost:3100/loki/api/v1/push';
const nodeEnv = process.env.NODE_ENV || 'development';

// Formatar logs com timestamp
const customFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, ...rest }) => {
    const meta = Object.keys(rest).length ? JSON.stringify(rest) : '';
    return `${timestamp} [${level.toUpperCase()}]: ${message} ${meta}`.trim();
  })
);

const transports = [
  // Console transport para desenvolvimento
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }),
  // File transport
  new winston.transports.File({
    filename: 'logs/error.log',
    level: 'error',
    format: customFormat
  }),
  new winston.transports.File({
    filename: 'logs/combined.log',
    format: customFormat
  })
];

// Adicionar Loki transport se a URL estiver configurada
if (lokiUrl && lokiUrl !== 'http://localhost:3100/loki/api/v1/push') {
  transports.push(
    new LokiTransport({
      host: lokiUrl,
      json: true,
      timer: 5, // Envia logs a cada 5 segundos
      timeout: 30000,
      basicAuth: null,
      labels: {
        app: 'cesf-nodejs',
        environment: nodeEnv,
        namespace: 'nodejs'
      },
      onConnectionError: (err) => console.error('Loki connection error:', err)
    })
  );
}

const logger = winston.createLogger({
  level: nodeEnv === 'production' ? 'info' : 'debug',
  format: customFormat,
  defaultMeta: { service: 'cesf-nodejs' },
  transports: transports
});

// Logs nao capturados de exceções
logger.handle = (level, message, error) => {
  if (error instanceof Error) {
    logger[level](message, {
      error: error.message,
      stack: error.stack
    });
  } else {
    logger[level](message, error);
  }
};

module.exports = logger;
