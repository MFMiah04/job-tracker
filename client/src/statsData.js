import { FS_RANK } from './constants.js'

// The Stats page's calculations, kept apart from the page so they can be tested

export function localDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Midnight in local time on a YYYY-MM-DD date. new Date('YYYY-MM-DD') alone means midnight UTC,
// which is an hour out in summer.
const localMidnight = dateStr => new Date(`${dateStr}T00:00:00`)

const weekLabel = monday => monday.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

// Returns the Monday of the week that contains dateStr
function weekStart(dateStr) {
  const d = new Date(dateStr)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  return localDateStr(d)
}

// Groups jobs by week and fills in any gaps (weeks with 0 applications)
export function buildWeeklyData(jobs) {
  const withDates = jobs.filter(j => j.applied_at)
  if (withDates.length === 0) return []

  const counts = {}
  for (const job of withDates) {
    const w = weekStart(job.applied_at)
    counts[w] = (counts[w] || 0) + 1
  }

  const weeks = Object.keys(counts).sort()

  const result = []
  const current = localMidnight(weeks[0])
  const end = localMidnight(weeks[weeks.length - 1])
  while (current <= end) {
    result.push({ label: weekLabel(current), count: counts[localDateStr(current)] || 0 })
    current.setDate(current.getDate() + 7)
  }
  return result
}

export const fsRank = j => FS_RANK[j.furthest_status] ?? -1

export function computeRangeStats(jobs, from, to) {
  const start = from ? localMidnight(from) : null
  const end   = to   ? new Date(to + 'T23:59:59') : new Date()
  const inRange = jobs.filter(j => {
    if (!j.applied_at) return false
    const d = new Date(j.applied_at)
    if (start && d < start) return false
    if (d > end) return false
    return true
  })
  const submitted = inRange
  const n = submitted.length
  // responded = company sent any reply (reached OA+ OR was directly rejected)
  const responded = submitted.filter(j => j.status === 'Rejected' || fsRank(j) >= FS_RANK.OA).length
  const oa        = submitted.filter(j => fsRank(j) >= FS_RANK.OA).length
  const interview = submitted.filter(j => fsRank(j) >= FS_RANK.Interview).length
  const offers    = submitted.filter(j => fsRank(j) >= FS_RANK.Offer).length
  const pct = (num) => n === 0 ? null : Math.round((num / n) * 100)
  return { applied: n, responseRate: pct(responded), oaRate: pct(oa), interviewRate: pct(interview), offers }
}
