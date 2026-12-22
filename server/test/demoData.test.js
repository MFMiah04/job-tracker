const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDemoData } = require('../demoData');
const { VALID_STATUSES } = require('../statuses');

// Dates are counted from today, so check a start on each day of the week
const WEEK = [21, 22, 23, 24, 25, 26, 27].map(day => new Date(Date.UTC(2026, 11, day, 9)));
const isWeekend = date => [0, 6].includes(new Date(date).getUTCDay());

test('history is in order, in the past and never at a weekend, whatever day it is', () => {
  for (const now of WEEK) {
    for (const { company, events } of buildDemoData(now).jobs) {
      const days = events.map(ev => ev.created_at.slice(0, 10));
      assert.deepEqual(days, [...days].sort(), company);
      assert.ok(events.every(ev => new Date(ev.created_at) < now && !isWeekend(ev.created_at)), company);
      // Two events on one day are ordered by stage, so the last one must also be the later stage
      events.slice(1).forEach((ev, i) => {
        if (days[i] === days[i + 1]) {
          assert.ok(VALID_STATUSES.indexOf(ev.status) > VALID_STATUSES.indexOf(events[i].status), company);
        }
      });
    }
  }
});

test('open tasks are due from today on, and not at a weekend', () => {
  for (const now of WEEK) {
    const open = buildDemoData(now).jobs.flatMap(job => job.tasks).filter(task => !task.done_at);
    assert.ok(open.length >= 4);
    assert.ok(open.every(task => task.due_at > now.toISOString().slice(0, 10) && !isWeekend(task.due_at)));
  }
});

test('company and job title together are unique, since the demo matches rows up by them', () => {
  const names = buildDemoData().jobs.map(job => `${job.company} ${job.job_title}`);
  assert.equal(new Set(names).size, names.length);
});
