const test = require('node:test');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');

process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_EMAIL = 'admin@test.example';
process.env.MAX_USERS = '2';

// Swap in an in-memory Postgres before anything loads db.js, so tests never reach a real database
const pg = new PGlite();
const query = (text, params) => pg.query(text, params);
require.cache[require.resolve('../db')] = {
  exports: { query, connect: async () => ({ query, release() {} }) },
};
const { app, setUpDatabase } = require('../index');
const { DEMO_EMAIL } = require('../demo');
const { deriveJobState } = require('../routes/jobs');
const { VALID_STATUSES } = require('../statuses');

let server, demo, admin, other, otherJob;

async function call(method, path, token, body) {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}
const register = email => call('POST', '/auth/register', null, { email, password: 'long enough' });

// Everything stored, to show that nothing changed
async function everything() {
  const tables = ['users', 'jobs', 'job_status_events', 'tasks', 'experiments'];
  return Promise.all(tables.map(async t => (await query(`SELECT * FROM ${t} ORDER BY id`)).rows));
}

test.before(async () => {
  await setUpDatabase();
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));

  // The demo exists first, so both sign-ups below only fit if it isn't counted
  demo = (await call('POST', '/auth/demo')).data;
  admin = (await register('admin@test.example')).data;
  other = (await register('other@test.example')).data;
  otherJob = (await call('POST', '/jobs', other.token, { company: 'Private Ltd', job_title: 'Developer' })).data;
});
test.after(async () => {
  server.close();
  await pg.close();
});

test('the demo opens without registering', async () => {
  assert.equal(demo.user.email, DEMO_EMAIL);
  assert.equal(demo.user.demo, true);
  const { status, data } = await call('GET', '/jobs', demo.token);
  assert.equal(status, 200);
  assert.ok(data.length > 30);
});

test('the demo covers every status, each one derived from its history', async () => {
  const { data: jobs } = await call('GET', '/jobs', demo.token);
  assert.deepEqual(new Set(jobs.map(j => j.status)), new Set(VALID_STATUSES));
  for (const job of jobs) {
    const { data: events } = await call('GET', `/jobs/${job.id}/events`, demo.token);
    const state = deriveJobState(events.reverse());
    assert.equal(job.status, state.status, job.company);
    assert.equal(job.furthest_status, state.furthestStatus, job.company);
    assert.equal(job.applied_at, state.appliedAt, job.company);
  }
});

test('every write is refused and changes nothing', async () => {
  const { data: [job] } = await call('GET', '/jobs', demo.token);
  const { data: [event] } = await call('GET', `/jobs/${job.id}/events`, demo.token);
  const { data: [task] } = await call('GET', '/tasks', demo.token);
  const { data: [experiment] } = await call('GET', '/experiments', demo.token);
  const before = await everything();

  const writes = [
    ['POST', '/jobs', { company: 'X', job_title: 'Y' }],
    ['PUT', `/jobs/${job.id}`, { company: 'X', job_title: 'Y' }],
    ['DELETE', `/jobs/${job.id}`],
    ['POST', `/jobs/${job.id}/events`, { status: 'Offer' }],
    ['PUT', `/jobs/${job.id}/events/${event.id}`, { status: 'Offer' }],
    ['DELETE', `/jobs/${job.id}/events/${event.id}`],
    ['POST', '/tasks', { job_id: job.id, title: 'X' }],
    ['PUT', `/tasks/${task.id}`, { title: 'X', done: true }],
    ['DELETE', `/tasks/${task.id}`],
    ['POST', '/experiments', { name: 'X' }],
    ['PUT', `/experiments/${experiment.id}`, { name: 'X' }],
    ['DELETE', `/experiments/${experiment.id}`],
    ['POST', '/auth/change-password', { current_password: 'anything', new_password: 'something else' }],
    ['POST', `/admin/users/${other.user.id}/reset-password`],
    ['DELETE', `/admin/users/${other.user.id}`],
    ['DELETE', `/admin/users/${demo.user.id}`],
  ];
  for (const [method, path, body] of writes) {
    const { status, data } = await call(method, path, demo.token, body);
    assert.equal(status, 403, `${method} ${path}`);
    assert.match(data.error, /read-only/);
  }
  assert.deepEqual(await everything(), before);
});

test('the demo cannot see the admin pages', async () => {
  assert.equal((await call('GET', '/admin/users', demo.token)).status, 403);
  assert.deepEqual((await call('GET', '/admin/status', demo.token)).data, { isAdmin: false });
});

test("the demo cannot see another user's data, or the other way round", async () => {
  assert.equal((await call('GET', `/jobs/${otherJob.id}`, demo.token)).status, 404);
  assert.deepEqual((await call('GET', `/jobs/${otherJob.id}/events`, demo.token)).data, []);
  assert.deepEqual((await call('GET', `/tasks?job_id=${otherJob.id}`, demo.token)).data, []);
  const { data: demoJobs } = await call('GET', '/jobs', demo.token);
  assert.ok(demoJobs.every(j => j.user_id === demo.user.id));
  const { data: otherJobs } = await call('GET', '/jobs', other.token);
  assert.deepEqual(otherJobs.map(j => j.company), ['Private Ltd']);
});

test('the demo account has no password that works', async () => {
  const { rows: [{ password_hash }] } = await query('SELECT password_hash FROM users WHERE is_demo');
  for (const password of [password_hash, 'demo', 'password']) {
    assert.equal((await call('POST', '/auth/login', null, { email: DEMO_EMAIL, password })).status, 401);
  }
});

test('the demo does not use up a sign-up place', async () => {
  assert.ok(admin.token && other.token); // MAX_USERS is 2 and both fitted alongside the demo
  assert.equal((await register('third@test.example')).status, 403);
  assert.equal((await call('GET', '/admin/status', admin.token)).data.userCount, 2);
});

test('the admin does not see the demo account and cannot reset or remove it', async () => {
  const { data } = await call('GET', '/admin/users', admin.token);
  assert.deepEqual(data.users.map(u => u.email), ['admin@test.example', 'other@test.example']);
  assert.equal((await call('POST', `/admin/users/${demo.user.id}/reset-password`, admin.token)).status, 404);
  assert.equal((await call('DELETE', `/admin/users/${demo.user.id}`, admin.token)).status, 404);
});

test('visits on the same day share one copy; the next day it is rebuilt', async () => {
  const ids = async () => (await query('SELECT id FROM jobs WHERE user_id = $1 ORDER BY id', [demo.user.id])).rows;
  const first = await ids();
  await call('POST', '/auth/demo');
  assert.deepEqual(await ids(), first);

  await query("UPDATE jobs SET created_at = created_at - INTERVAL '1 day' WHERE user_id = $1", [demo.user.id]);
  const again = (await call('POST', '/auth/demo')).data;
  const rebuilt = await ids();
  assert.equal(again.user.id, demo.user.id);
  assert.equal(rebuilt.length, first.length);
  assert.notDeepEqual(rebuilt, first);
  assert.equal((await query('SELECT COUNT(*)::int AS n FROM users WHERE is_demo')).rows[0].n, 1);
  assert.equal((await call('GET', '/jobs', other.token)).data.length, 1); // other users' jobs are left alone
});

test('ordinary accounts can still write, and status still follows the history', async () => {
  const path = `/jobs/${otherJob.id}`;
  await call('POST', `${path}/events`, other.token, { status: 'Interview' });
  const { data: rejected } = await call('POST', `${path}/events`, other.token, { status: 'Rejected' });
  let job = (await call('GET', path, other.token)).data;
  assert.deepEqual([job.status, job.furthest_status], ['Rejected', 'Interview']);

  await call('DELETE', `${path}/events/${rejected.id}`, other.token);
  job = (await call('GET', path, other.token)).data;
  assert.deepEqual([job.status, job.furthest_status], ['Interview', 'Interview']);
});
