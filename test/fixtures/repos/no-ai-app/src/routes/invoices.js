import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export function registerInvoices(app) {
  app.get('/invoices/:id', async (req, res) => {
    const { rows } = await pool.query('select id, total_cents from invoices where id = $1', [
      req.params.id,
    ]);
    if (rows.length === 0) {
      res.status(404).json({ error: 'not found' });
      return;
    }
    res.json(rows[0]);
  });
}
