import pg from 'pg';

// Dates renvoyées en texte brut, à l'heure locale de la clinique.
pg.types.setTypeParser(1114, (v) => v);
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || 'nouralya',
  user: process.env.DB_USER || 'nouralya_app',
  password: process.env.DB_PASSWORD,
});

// Mode "extended" : une seule instruction SQL par requête.
export const query = (text, values = []) => pool.query({ text, values, queryMode: 'extended' });
export const all = async (text, values) => (await query(text, values)).rows;
export const one = async (text, values) => (await query(text, values)).rows[0];

export async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
