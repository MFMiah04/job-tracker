const pool = require('./db');
const { buildDemoData } = require('./demoData');
const { recalculateJobs } = require('./routes/jobs');

// The one demo account, shared by every visitor and read-only (see middleware/auth.js).
// .example is a reserved ending, so this can never be somebody's real address.
const DEMO_EMAIL = 'demo@jobtracker.example';
// Not a bcrypt hash, so no password ever matches it
const NO_PASSWORD = 'demo account, no password';

// Any fixed number: stops two visitors rebuilding the demo at the same moment
const REBUILD_LOCK = 20261222;

// `fresh` = the applications were built today, so their dates are still right
const FIND_DEMO = `
  SELECT u.id, u.email,
         EXISTS (SELECT 1 FROM jobs j WHERE j.user_id = u.id AND j.created_at::date = CURRENT_DATE) AS fresh
  FROM users u WHERE u.is_demo`;

// Returns the demo user, creating it on first use and rebuilding its data on the first visit each day
async function getDemoUser() {
  const { rows: [demo] } = await pool.query(FIND_DEMO);
  if (demo?.fresh) return { id: demo.id, email: demo.email };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [REBUILD_LOCK]);
    let { rows: [user] } = await client.query(FIND_DEMO); // someone else may have just done it
    if (!user) {
      ({ rows: [user] } = await client.query(
        'INSERT INTO users (email, password_hash, is_demo) VALUES ($1, $2, TRUE) RETURNING id, email',
        [DEMO_EMAIL, NO_PASSWORD]
      ));
    }
    if (!user.fresh) await rebuildDemoData(client, user.id);
    await client.query('COMMIT');
    return { id: user.id, email: user.email };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Replaces everything the demo user owns with today's version of the demo data
async function rebuildDemoData(client, userId) {
  const { jobs, experiments } = buildDemoData();

  // Events and tasks go with their jobs via ON DELETE CASCADE
  await client.query('DELETE FROM jobs WHERE user_id = $1', [userId]);
  await client.query('DELETE FROM experiments WHERE user_id = $1', [userId]);

  const { rows: inserted } = await client.query(
    `INSERT INTO jobs (user_id, company, job_title, source, salary_min, salary_max, notes)
     SELECT $1, x.company, x.job_title, x.source, x.salary_min, x.salary_max, x.notes
     FROM jsonb_to_recordset($2::jsonb)
       AS x(company TEXT, job_title TEXT, source TEXT, salary_min INTEGER, salary_max INTEGER, notes TEXT)
     RETURNING id, company, job_title`,
    [userId, JSON.stringify(jobs)]
  );
  const idOf = job => inserted.find(row => row.company === job.company && row.job_title === job.job_title).id;
  const events = jobs.flatMap(job => job.events.map(ev => ({ ...ev, job_id: idOf(job) })));
  const tasks = jobs.flatMap(job => job.tasks.map(task => ({ ...task, job_id: idOf(job) })));

  await client.query(
    `INSERT INTO job_status_events (job_id, status, created_at, notes, waiting)
     SELECT x.job_id, x.status, x.created_at, x.notes, x.waiting
     FROM jsonb_to_recordset($1::jsonb)
       AS x(job_id INTEGER, status TEXT, created_at TIMESTAMPTZ, notes TEXT, waiting BOOLEAN)`,
    [JSON.stringify(events)]
  );
  await client.query(
    `INSERT INTO tasks (user_id, job_id, title, link, given_at, due_at, done_at)
     SELECT $1, x.job_id, x.title, x.link, x.given_at, x.due_at, x.done_at
     FROM jsonb_to_recordset($2::jsonb)
       AS x(job_id INTEGER, title TEXT, link TEXT, given_at DATE, due_at DATE, done_at TIMESTAMPTZ)`,
    [userId, JSON.stringify(tasks)]
  );
  await client.query(
    `INSERT INTO experiments (user_id, name, start_date, end_date, notes)
     SELECT $1, x.name, x.start_date, x.end_date, x.notes
     FROM jsonb_to_recordset($2::jsonb) AS x(name TEXT, start_date DATE, end_date DATE, notes TEXT)`,
    [userId, JSON.stringify(experiments)]
  );

  // Status, furthest stage and applied date come from the events, as for any other job
  await recalculateJobs(inserted.map(row => row.id), client);
}

module.exports = { getDemoUser, DEMO_EMAIL };
