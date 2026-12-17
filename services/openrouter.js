const https = require('https');

function getOpenRouterConfig() {
  const apiKey = String(process.env.OPENROUTER_API_KEY || '').trim();
  const model = String(process.env.OPENROUTER_MODEL || '').trim();

  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY não configurada no ambiente.');
  }

  if (!model) {
    throw new Error('OPENROUTER_MODEL não configurado no ambiente.');
  }

  return {
    apiKey,
    model,
    siteUrl: String(process.env.OPENROUTER_SITE_URL || '').trim(),
    siteName: String(process.env.OPENROUTER_SITE_NAME || 'CESF Node.js').trim()
  };
}

function parseResponse(bodyText) {
  let payload;

  try {
    payload = JSON.parse(bodyText);
  } catch (error) {
    throw new Error('Resposta inválida recebida do OpenRouter.');
  }

  if (payload && payload.error && payload.error.message) {
    throw new Error(`OpenRouter: ${payload.error.message}`);
  }

  const content = payload
    && Array.isArray(payload.choices)
    && payload.choices[0]
    && payload.choices[0].message
    && typeof payload.choices[0].message.content === 'string'
    ? payload.choices[0].message.content.trim()
    : '';

  if (!content) {
    throw new Error('O modelo não retornou conteúdo para a análise.');
  }

  return content;
}

function requestOpenRouterChat(messages) {
  const config = getOpenRouterConfig();

  const payload = JSON.stringify({
    model: config.model,
    messages
  });

  const headers = {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    Authorization: `Bearer ${config.apiKey}`,
    'HTTP-Referer': config.siteUrl || 'http://localhost',
    'X-Title': config.siteName || 'CESF Node.js'
  };

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: 'openrouter.ai',
        path: '/api/v1/chat/completions',
        method: 'POST',
        headers
      },
      (res) => {
        let body = '';

        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 400) {
            try {
              return reject(new Error(parseResponse(body)));
            } catch (_) {
              return reject(new Error(`OpenRouter retornou status ${res.statusCode}.`));
            }
          }

          try {
            return resolve(parseResponse(body));
          } catch (error) {
            return reject(error);
          }
        });
      }
    );

    req.on('error', (error) => {
      reject(new Error(`Falha ao consultar OpenRouter: ${error.message}`));
    });

    req.write(payload);
    req.end();
  });
}

module.exports = {
  getOpenRouterConfig,
  requestOpenRouterChat
};