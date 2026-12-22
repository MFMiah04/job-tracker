import process from 'node:process'
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildWeeklyData, computeRangeStats } from '../src/statsData.js'

process.env.TZ = 'Europe/London' // where the clocks changed on 25 October 2026 and 28 March 2027

const applied = (...dates) => dates.map(applied_at => ({ applied_at, status: 'Applied', furthest_status: 'Applied' }))
const labels = jobs => buildWeeklyData(jobs).map(week => week.label)

test('the last week is kept when the clocks go back during the chart', () => {
  const weeks = buildWeeklyData(applied('2026-10-14T10:00:00Z', '2026-11-05T10:00:00Z', '2026-11-06T10:00:00Z'))
  assert.deepEqual(weeks, [
    { label: '12 Oct', count: 1 },
    { label: '19 Oct', count: 0 },
    { label: '26 Oct', count: 0 },
    { label: '2 Nov', count: 2 },
  ])
})

test('every week is kept when the clocks go forward, or do not change', () => {
  assert.deepEqual(labels(applied('2027-03-17T10:00:00Z', '2027-04-01T10:00:00Z')), ['15 Mar', '22 Mar', '29 Mar'])
  assert.deepEqual(labels(applied('2026-07-01T10:00:00Z', '2026-07-08T10:00:00Z')), ['29 Jun', '6 Jul'])
})

test('one week, or none', () => {
  assert.deepEqual(buildWeeklyData(applied('2026-07-01T10:00:00Z')), [{ label: '29 Jun', count: 1 }])
  assert.deepEqual(buildWeeklyData([]), [])
})

test('a period counts whole days, including its first and last', () => {
  // Summer time: 23:30 UTC is already half past midnight the next day
  const jobs = applied('2026-09-30T22:30:00Z', '2026-09-30T23:30:00Z', '2026-10-08T22:30:00Z', '2026-10-08T23:30:00Z')
  assert.equal(computeRangeStats(jobs, '2026-10-01', '2026-10-08').applied, 2)
})

test('a period with no end runs up to now', () => {
  assert.equal(computeRangeStats(applied('2026-01-05T10:00:00Z', '2999-01-01T10:00:00Z'), '2026-01-01', '').applied, 1)
})
