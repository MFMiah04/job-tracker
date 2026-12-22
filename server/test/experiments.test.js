const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { PGlite } = require('@electric-sql/pglite');

process.env.JWT_SECRET = 'test-secret';
process.env.TZ = 'Europe/London'; // a date read as local midnight in summer would slip back a day

// Swap in an in-memory Postgres before anything loads db.js, so tests never reach a real database
const pg = new PGlite();
require.cache[require.resolve('../db')] = { exports: { query: (text, params) => pg.query(text, params) } };
const { app, setUpDatabase } = require('../index');

let server, token;

async function call(method, path, body) {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/experiments${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return res.json();
}

test.before(async () => {
  await setUpDatabase();
  const { rows: [user] } = await pg.query("INSERT INTO users (email, password_hash) VALUES ('a@test.example', '-') RETURNING id");
  token = jwt.sign({ id: user.id, email: 'a@test.example' }, process.env.JWT_SECRET);
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
});
test.after(async () => {
  server.close();
  await pg.close();
});

test('change log dates are plain dates when added, listed and edited', async () => {
  const dates = ({ start_date, end_date }) => [start_date, end_date];

  const added = await call('POST', '', { name: 'First CV', start_date: '2026-07-01', end_date: '2026-08-31' });
  assert.deepEqual(dates(added), ['2026-07-01', '2026-08-31']);

  const [listed] = await call('GET', '');
  assert.deepEqual(listed, added);

  // Saving an entry exactly as it was listed must not move its dates
  const saved = await call('PUT', `/${listed.id}`, listed);
  assert.deepEqual(saved, listed);

  const open = await call('PUT', `/${listed.id}`, { ...listed, end_date: '' });
  assert.deepEqual(dates(open), ['2026-07-01', null]);
});

test('newest change log entries come first, those without a start date last', async () => {
  await call('POST', '', { name: 'No dates' });
  await call('POST', '', { name: 'Second CV', start_date: '2026-09-01' });
  assert.deepEqual((await call('GET', '')).map(e => e.name), ['Second CV', 'First CV', 'No dates']);
});
