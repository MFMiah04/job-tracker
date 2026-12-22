const { ACTIVE_STAGES } = require('./statuses');

// Invented applications for the demo account. Every number is a count of days before today
// (or after today for `due`), so the demo always looks current.
//   history: [status, daysAgo, note?], oldest first. A job's status comes from this, as everywhere else.
//   todo:    the latest OA/Interview round is still to be done (otherwise it is waiting on the employer)
const APPLICATIONS = [
  {
    company: 'Tallowmere Systems', job_title: 'Graduate Software Engineer', source: 'LinkedIn', salary: [34000, 38000],
    history: [['Applied', 1]],
  },
  {
    company: 'Dunmarrow Insurance', job_title: 'Junior Data Analyst', source: 'Company site', salary: [30000, 34000],
    notes: 'Claims team. The advert asks for SQL, Excel and some Power BI.',
    history: [['Applied', 2], ['OA', 1, 'SQL and Excel, 75 minutes']], todo: true,
    tasks: [{ title: 'Complete the SQL and Excel assessment', link: 'https://example.com/assessment', given: 1, due: 4 }],
  },
  {
    company: 'Vellumbrook Publishing', job_title: 'Junior Full Stack Developer', source: 'Welcome to the Jungle', salary: [33000, 37000],
    history: [['Applied', 3]],
  },
  {
    company: 'Skerrywell Transport', job_title: 'Graduate Data Engineer', source: 'Gradcracker', salary: [35000, 40000],
    history: [['Applied', 5], ['OA', 4, 'Two Python questions and one SQL question']],
    tasks: [{ title: 'Complete the coding test', given: 4, done: 3 }],
  },
  {
    company: 'Foxmarrow Games', job_title: 'Junior Backend Developer', source: 'Recruiter', salary: [32000, 36000],
    history: [['Applied', 5]],
  },
  {
    company: 'Cobblewren Labs', job_title: 'Junior AI Engineer', source: 'Referral', salary: [40000, 46000],
    notes: 'Small team building a document search tool. They want someone who can explain trade-offs.',
    history: [['Applied', 6], ['Interview', 1, 'Video call with the engineering lead, 45 minutes']], todo: true,
    tasks: [
      { title: 'Prepare a five minute walkthrough of my final year project', given: 1, due: 2 },
      { title: 'Read their product documentation', given: 1, due: 1 },
    ],
  },
  {
    company: 'Nettlebrook Health', job_title: 'Associate Software Engineer', source: 'LinkedIn', salary: [35000, 39000],
    history: [['Applied', 6], ['Rejected', 3, 'They wanted two years of experience']],
  },
  {
    company: 'Harbourquill Energy', job_title: 'Business Intelligence Analyst', source: 'LinkedIn', salary: [31000, 35000],
    history: [['Applied', 8]],
  },
  {
    company: 'Osterwick Digital', job_title: 'Junior Frontend Developer', source: 'Indeed', salary: [29000, 33000],
    history: [['Applied', 9], ['OA', 7, 'Build a small React component']], todo: true,
  },
  {
    company: 'Larkfennel Bank', job_title: 'Graduate Technology Programme', source: 'Company site', salary: [42000, 45000],
    notes: 'Two year programme with three rotations. Office is near Moorgate.',
    history: [['Applied', 12], ['OA', 9, 'Numerical and coding test'], ['Interview', 2, 'Assessment day, group task and two interviews']], todo: true,
    tasks: [
      { title: 'Practise two system design questions', given: 2, due: 6 },
      { title: 'Complete the numerical and coding test', given: 9, done: 7 },
    ],
  },
  {
    company: 'Mossgrave Foods', job_title: 'Data Analyst', source: 'LinkedIn', salary: [30000, 34000],
    history: [['Applied', 13], ['Rejected', 6]],
  },
  {
    company: 'Tidewren Travel', job_title: 'Junior Python Developer', source: 'Welcome to the Jungle', salary: [34000, 38000],
    history: [['Applied', 14], ['OA', 11, 'Take-home task, about three hours'], ['Interview', 5, 'Talked through my take-home task']],
    tasks: [{ title: 'Send back the take-home task', given: 11, done: 9 }],
  },
  {
    company: 'Silverfenn Legal', job_title: 'Junior Software Developer', source: 'Recruiter', salary: [30000, 34000],
    history: [['Applied', 16]],
  },
  {
    company: 'Wickerdale Retail', job_title: 'Graduate Data Analyst', source: 'Bright Network', salary: [29000, 32000],
    history: [['Applied', 19], ['OA', 15], ['Rejected', 8, 'Passed the test but the role was filled']],
  },
  {
    company: 'Juniperfold', job_title: 'Graduate Machine Learning Engineer', source: 'LinkedIn', salary: [38000, 44000],
    history: [['Applied', 20], ['OA', 16, 'Statistics quiz and a short modelling task']],
    tasks: [{ title: 'Complete the modelling task', given: 16, done: 13 }],
  },
  {
    company: 'Yarrowgate Rail', job_title: 'Graduate Software Engineer', source: 'Gradcracker', salary: [33000, 36000],
    history: [['Applied', 22], ['Interview', 14, 'Phone call with HR'], ['Interview', 6, 'Technical interview with two engineers']],
    tasks: [{ title: 'Revise data structures for the technical interview', given: 12, done: 7 }],
  },
  {
    company: 'Orchardine', job_title: 'Junior Data Scientist', source: 'Referral', salary: [36000, 40000],
    history: [['Applied', 26], ['OA', 22], ['Interview', 15], ['Withdrawn', 9, 'The role moved to Leeds, five days in the office']],
  },
  {
    company: 'Umberfold Studio', job_title: 'Junior Web Developer', source: 'Indeed', salary: [27000, 30000],
    history: [['Applied', 27]],
  },
  {
    company: 'Inkwillow Education', job_title: 'Junior Software Engineer', source: 'Company site', salary: [30000, 33000],
    history: [['Applied', 28], ['Rejected', 18]],
  },
  {
    company: 'Candlemoor Housing', job_title: 'Data Analyst', source: 'LinkedIn', salary: [28000, 32000],
    history: [['Applied', 33]],
  },
  {
    company: 'Driftmere Analytics', job_title: 'Junior Data Engineer', source: 'LinkedIn', salary: [35000, 39000],
    history: [['Applied', 36], ['OA', 31], ['Interview', 24], ['Rejected', 14, 'Good feedback. They chose someone with cloud experience']],
  },
  {
    company: 'Tarnbridge Software', job_title: 'Graduate Developer', source: 'Referral', salary: [36000, 40000],
    notes: 'Hybrid, two days a week in the office.',
    history: [
      ['Applied', 40],
      ['Interview', 31, 'Call with the hiring manager'],
      ['Interview', 17, 'Pair programming, one hour'],
      ['Offer', 4, '£38,000, reply within ten days'],
    ],
    tasks: [{ title: 'Reply to the offer', given: 4, due: 3 }],
  },
  {
    company: 'Glasswren', job_title: 'Junior Platform Engineer', source: 'Welcome to the Jungle', salary: [36000, 41000],
    history: [['Applied', 41], ['Rejected', 29]],
  },
  {
    company: 'Lanternfold Media', job_title: 'Junior Data Analyst', source: 'Indeed', salary: [27000, 30000],
    history: [['Applied', 43]],
  },
  {
    company: 'Eldermarsh Water', job_title: 'Graduate Data Analyst', source: 'Company site', salary: [29000, 33000],
    history: [['Applied', 47], ['OA', 41], ['Rejected', 33]],
  },
  {
    company: 'Saltmarrow Finance', job_title: 'Graduate Software Engineer', source: 'LinkedIn', salary: [40000, 45000],
    notes: 'Payments team. Mostly TypeScript and Postgres.',
    history: [
      ['Applied', 50],
      ['OA', 45, 'Two coding questions, 90 minutes'],
      ['Interview', 36, 'Technical interview'],
      ['Interview', 24, 'Met the team'],
      ['Offer', 9, '£43,000'],
      ['Accepted', 1, 'Signed the contract'],
    ],
  },
  {
    company: 'Windlecombe Systems', job_title: 'Junior QA Engineer', source: 'Recruiter', salary: [28000, 32000],
    history: [['Applied', 52], ['Withdrawn', 46, 'Fixed six month contract, not permanent']],
  },
  {
    company: 'Marrowbridge Logistics', job_title: 'Junior Backend Developer', source: 'LinkedIn', salary: [33000, 37000],
    history: [['Applied', 55]],
  },
  {
    company: 'Hollowfern Bio', job_title: 'Research Software Engineer', source: 'Company site', salary: [34000, 38000],
    history: [['Applied', 58]],
  },
  {
    company: 'Ravelstoke Motors', job_title: 'Graduate Software Engineer', source: 'Gradcracker', salary: [33000, 37000],
    history: [['Applied', 61], ['OA', 55], ['Rejected', 47]],
  },
  {
    company: 'Mirefield Security', job_title: 'Junior Security Analyst', source: 'LinkedIn', salary: [32000, 36000],
    history: [['Applied', 64], ['Rejected', 51]],
  },
  {
    company: 'Bellwether Vale', job_title: 'Junior Data Scientist', source: 'Bright Network', salary: [34000, 38000],
    history: [['Applied', 67], ['OA', 61], ['Interview', 52], ['Rejected', 41, 'Asked for more depth on statistics']],
  },
  {
    company: 'Stonequill', job_title: 'Associate Data Engineer', source: 'LinkedIn', salary: [34000, 38000],
    history: [['Applied', 70]],
  },
  {
    company: 'Kestrelmoor Aviation', job_title: 'Graduate Software Engineer', source: 'Gradcracker', salary: [32000, 35000],
    history: [['Applied', 74], ['OA', 69], ['Withdrawn', 62, 'Would have needed to relocate']],
  },
  {
    company: 'Ashquill Research', job_title: 'Junior Data Analyst', source: 'Indeed', salary: [28000, 31000],
    history: [['Applied', 77], ['Rejected', 66]],
  },
  {
    company: 'Dunmarrow Insurance', job_title: 'Junior BI Developer', source: 'Company site', salary: [30000, 34000],
    history: [['Applied', 80]],
  },
];

// Change log entries on the Stats page, for comparing one period with another
const EXPERIMENTS = [
  { name: 'First version of my CV', start: 84, end: 44, notes: 'One page, education at the top' },
  { name: 'Projects moved to the top', start: 43, end: 22, notes: 'Added links to code and live sites' },
  { name: 'Applying within two days', start: 21, notes: 'Only adverts posted in the last 48 hours' },
];

const DAY_MS = 86400000;

// The date `days` from today (negative = in the past), in UTC, moved off weekends: past dates go
// back to Friday and future dates go on to Monday, so nothing happens on a Saturday or Sunday.
function weekday(now, days) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + days * DAY_MS);
  const day = d.getUTCDay();
  if (day === 6) d.setUTCDate(d.getUTCDate() + (days > 0 ? 2 : -1));
  if (day === 0) d.setUTCDate(d.getUTCDate() + (days > 0 ? 1 : -2));
  return d;
}

const dateOnly = d => d.toISOString().slice(0, 10);

// Turns the lists above into rows with real dates, counted from `now`
function buildDemoData(now = new Date()) {
  const jobs = APPLICATIONS.map((app, i) => {
    // A different working hour for each job, so jobs from the same day keep a steady order
    const at = daysAgo => {
      const d = weekday(now, -daysAgo);
      d.setUTCHours(16 - (i % 8), 50 - (i % 50));
      return d.toISOString();
    };
    return {
      company: app.company,
      job_title: app.job_title,
      source: app.source,
      salary_min: app.salary[0],
      salary_max: app.salary[1],
      notes: app.notes ?? null,
      events: app.history.map(([status, daysAgo, notes = null], n) => ({
        status,
        notes,
        created_at: at(daysAgo),
        // Earlier rounds are finished; the latest one is still to do only if marked `todo`
        waiting: ACTIVE_STAGES.includes(status) && !(app.todo && n === app.history.length - 1),
      })),
      tasks: (app.tasks || []).map(task => ({
        title: task.title,
        link: task.link ?? null,
        given_at: dateOnly(weekday(now, -task.given)),
        due_at: task.due ? dateOnly(weekday(now, task.due)) : null,
        done_at: task.done ? at(task.done) : null,
      })),
    };
  });

  const experiments = EXPERIMENTS.map(exp => ({
    name: exp.name,
    notes: exp.notes,
    start_date: dateOnly(new Date(now.getTime() - exp.start * DAY_MS)),
    end_date: exp.end ? dateOnly(new Date(now.getTime() - exp.end * DAY_MS)) : null,
  }));

  return { jobs, experiments };
}

module.exports = { buildDemoData };
