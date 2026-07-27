import express from 'express';
import pino from 'pino';

import { registerHealth } from './routes/health.js';
import { registerInvoices } from './routes/invoices.js';

const log = pino({ level: process.env.LOG_LEVEL ?? 'info' });
const app = express();

app.use(express.json());
registerHealth(app);
registerInvoices(app);

app.use((err, _req, res, _next) => {
  log.error({ err }, 'request failed');
  res.status(500).json({ error: 'internal error' });
});

app.listen(Number(process.env.PORT ?? 3000), () => {
  log.info('listening');
});
