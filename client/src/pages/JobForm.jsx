import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { STATUSES, PIPELINE_RANK } from '../constants'
import TaskPanel from '../components/TaskPanel'
import { ACTIVE_STAGES } from '../nextStep'

const EMPTY_FORM = {
  company: '',
  job_title: '',
  source: '',
  salary_min: '',
  salary_max: '',
  notes: '',
}

// How long to wait after the last keystroke before auto-saving an edit
const AUTOSAVE_DELAY_MS = 700

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Stage a new history event most likely is, given the latest one (another round after an interview)
const NEXT_STATUS = { Applied: 'OA', OA: 'Interview', Interview: 'Interview', Offer: 'Accepted' }

// The job fields as the API wants them: empty salaries become null rather than ''
function toPayload(form) {
  return {
    ...form,
    salary_min: form.salary_min === '' ? null : Number(form.salary_min),
    salary_max: form.salary_max === '' ? null : Number(form.salary_max),
  }
}

// Same order the server returns events in: by day, then pipeline stage, then time
function sortEvents(events) {
  return [...events].sort((a, b) => {
    const da = a.created_at.slice(0, 10), db = b.created_at.slice(0, 10)
    if (da !== db) return da < db ? -1 : 1
    const rankDiff = (PIPELINE_RANK[a.status] ?? 99) - (PIPELINE_RANK[b.status] ?? 99)
    if (rankDiff !== 0) return rankDiff
    return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0
  })
}

export default function JobForm() {
  const { id } = useParams()   // id is present on /jobs/:id/edit, undefined on /jobs/new
  const isEditing = Boolean(id)

  const { apiFetch, isDemo } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Back to wherever you came from; to Applications if this page was opened directly
  function goBack() {
    if (location.key !== 'default') navigate(-1)
    else navigate('/')
  }

  const [form, setForm] = useState(EMPTY_FORM)
  const [loading, setLoading] = useState(false)
  const [fetchError, setFetchError] = useState('')
  const [error, setError] = useState('')
  const [events, setEvents] = useState([])
  const [eventError, setEventError] = useState('')
  const [showAddEvent, setShowAddEvent] = useState(false)
  const [newEvent, setNewEvent] = useState({ status: 'Applied', created_at: '', notes: '' })

  // Auto-save (edit mode): 'idle' | 'saving' | 'saved' | 'invalid' | 'error'
  const [saveState, setSaveState] = useState('idle')
  const savedJson = useRef(null)   // the job as last saved; null until it has loaded
  const latestForm = useRef(form)  // for saving any pending change when leaving the page
  const saveTimer = useRef(null)

  // In edit mode, fetch the existing job and pre-populate the form
  useEffect(() => {
    if (!isEditing) return

    async function fetchJob() {
      try {
        const [jobRes, eventsRes] = await Promise.all([
          apiFetch(`/api/jobs/${id}`),
          apiFetch(`/api/jobs/${id}/events`),
        ])
        const data = await jobRes.json()
        if (!jobRes.ok) {
          setFetchError(data.error || 'Failed to load job')
          return
        }
        const loaded = {
          company: data.company || '',
          job_title: data.job_title || '',
          source: data.source || '',
          salary_min: data.salary_min ?? '',
          salary_max: data.salary_max ?? '',
          notes: data.notes || '',
        }
        savedJson.current = JSON.stringify(toPayload(loaded))
        setForm(loaded)
        if (eventsRes.ok) setEvents(await eventsRes.json())
      } catch {
        setFetchError('Network error — is the server running?')
      }
    }

    fetchJob()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Saves the job's fields if they've changed since the last save. Returns true when nothing is left unsaved.
  async function saveNow(current) {
    const body = JSON.stringify(toPayload(current))
    if (savedJson.current === null) return true
    if (body === savedJson.current) {
      // Back to what's already saved (e.g. a cleared field typed back in) — clear any warning
      setSaveState(prev => (prev === 'invalid' || prev === 'error' ? 'saved' : prev))
      return true
    }
    if (!current.company.trim() || !current.job_title.trim()) {
      setSaveState('invalid')
      return false
    }
    setSaveState('saving')
    setError('')
    try {
      const res = await apiFetch(`/api/jobs/${id}`, { method: 'PUT', body })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Could not save your changes')
        setSaveState('error')
        return false
      }
      savedJson.current = body
      setSaveState('saved')
      return true
    } catch {
      setError('Network error — your latest changes are not saved yet')
      setSaveState('error')
      return false
    }
  }

  // Edit mode: save a moment after you stop typing
  useEffect(() => {
    latestForm.current = form
    if (!isEditing || savedJson.current === null) return
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => saveNow(form), AUTOSAVE_DELAY_MS)
    return () => clearTimeout(saveTimer.current)
  }, [form]) // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the page some other way (a tab, the browser's back button) still saves the last change
  useEffect(() => {
    return () => {
      if (isEditing) saveNow(latestForm.current)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleBack() {
    clearTimeout(saveTimer.current)
    if (await saveNow(form)) {
      goBack()
      return
    }
    if (window.confirm('Your latest changes could not be saved. Leave anyway and lose them?')) {
      savedJson.current = null // don't try again on the way out
      goBack()
    }
  }

  function openAddEvent() {
    const latest = events[events.length - 1]
    setNewEvent({ status: NEXT_STATUS[latest?.status] || latest?.status || 'Applied', created_at: todayStr(), notes: '' })
    setShowAddEvent(true)
  }

  // Single onChange handler for all fields — [e.target.name] is computed property syntax
  // This avoids writing a separate handler for every field
  function handleChange(e) {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  // Sends an event request and reports failure in the History section.
  // Returns the response on success, null on failure.
  async function saveEvent(path, options) {
    setEventError('')
    try {
      const res = await apiFetch(path, options)
      if (res.ok) return res
      const data = await res.json().catch(() => ({}))
      setEventError(data.error || 'Could not save that change — please try again')
    } catch {
      setEventError('Network error — that change was not saved')
    }
    return null
  }

  async function handleEventDateBlur(eventId, newDate) {
    if (!newDate) return
    const res = await saveEvent(`/api/jobs/${id}/events/${eventId}`, {
      method: 'PUT',
      body: JSON.stringify({ created_at: newDate }),
    })
    if (res) setEvents(prev => sortEvents(prev))
  }

  async function handleEventNotesBlur(eventId, notes) {
    await saveEvent(`/api/jobs/${id}/events/${eventId}`, {
      method: 'PUT',
      body: JSON.stringify({ notes }),
    })
  }

  async function handleEventStatusChange(ev, newStatus) {
    const res = await saveEvent(`/api/jobs/${id}/events/${ev.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: newStatus }),
    })
    if (res) {
      setEvents(prev => sortEvents(prev.map(e => e.id === ev.id ? { ...e, status: newStatus } : e)))
    }
  }

  async function handleDeleteEvent(eventId) {
    if (!window.confirm('Delete this history event?')) return
    const res = await saveEvent(`/api/jobs/${id}/events/${eventId}`, { method: 'DELETE' })
    if (res) setEvents(prev => prev.filter(e => e.id !== eventId))
  }

  // OA/Interview rows: still to do, or done and waiting on them
  async function handleEventWaiting(ev, waiting) {
    if (Boolean(ev.waiting) === waiting) return
    const res = await saveEvent(`/api/jobs/${id}/events/${ev.id}`, {
      method: 'PUT',
      body: JSON.stringify({ waiting }),
    })
    if (res) setEvents(prev => prev.map(e => e.id === ev.id ? { ...e, waiting } : e))
  }

  async function handleAddEvent() {
    if (!newEvent.created_at) return
    const res = await saveEvent(`/api/jobs/${id}/events`, {
      method: 'POST',
      body: JSON.stringify(newEvent),
    })
    if (res) {
      setNewEvent({ status: 'Applied', created_at: '', notes: '' })
      setShowAddEvent(false)
      // Re-read the list: adding a newer stage marks earlier OA/Interview rounds as waiting
      try {
        const listRes = await apiFetch(`/api/jobs/${id}/events`)
        if (listRes.ok) setEvents(await listRes.json())
      } catch {
        setEventError('Saved, but the list could not be refreshed — reload the page')
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    // Editing saves automatically; pressing Enter just saves straight away
    if (isEditing) {
      clearTimeout(saveTimer.current)
      saveNow(form)
      return
    }

    setError('')
    setLoading(true)

    try {
      const res = await apiFetch('/api/jobs', {
        method: 'POST',
        body: JSON.stringify(toPayload(form)),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Something went wrong')
        return
      }

      goBack()
    } catch {
      setError('Network error — is the server running?')
    } finally {
      setLoading(false)
    }
  }

  if (fetchError) {
    return (
      <div className="form-page">
        <p className="error-msg">{fetchError}</p>
        <Link to="/">← Back to dashboard</Link>
      </div>
    )
  }

  return (
    <div className="form-page">
      <div className="form-card">
        <div className="form-page-header">
          {isEditing && (
            <button type="button" className="back-link btn-back" onClick={handleBack}>← Back</button>
          )}
          <h1>{!isEditing ? 'Add application' : isDemo ? 'View application' : 'Edit application'}</h1>
          {isDemo && <p className="save-state">This form is switched off in the demo</p>}
          {isEditing && !isDemo && (
            <p className={`save-state ${saveState}`} aria-live="polite">
              {{
                saving: 'Saving…',
                saved: 'All changes saved',
                invalid: 'Company and job title are required — not saved',
                error: 'Not saved',
                idle: 'Changes save automatically',
              }[saveState]}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          {/* A disabled fieldset switches off every control inside it */}
          <fieldset className="plain-fieldset" disabled={isDemo}>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="company">Company *</label>
                <input
                  id="company"
                  name="company"
                  type="text"
                  value={form.company}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="job_title">Job title *</label>
                <input
                  id="job_title"
                  name="job_title"
                  type="text"
                  value={form.job_title}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-row-salaries">
              <div className="form-group">
                <label htmlFor="source">Source</label>
                <input
                  id="source"
                  name="source"
                  type="text"
                  placeholder="LinkedIn, referral, etc."
                  value={form.source}
                  onChange={handleChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="salary_min">Salary min (£)</label>
                <input
                  id="salary_min"
                  name="salary_min"
                  type="number"
                  value={form.salary_min}
                  onChange={handleChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="salary_max">Salary max (£)</label>
                <input
                  id="salary_max"
                  name="salary_max"
                  type="number"
                  value={form.salary_max}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="notes">Notes</label>
              <textarea
                id="notes"
                name="notes"
                rows={4}
                placeholder="Recruiter name, interview notes, next steps…"
                value={form.notes}
                onChange={handleChange}
              />
            </div>
          </fieldset>

          {error && <p className="error-msg">{error}</p>}

          {isEditing && (
            <div className="history-section">
              <p className="history-label">Tasks</p>
              <TaskPanel jobId={id} />
            </div>
          )}

          {isEditing && (
            <fieldset className="plain-fieldset history-section" disabled={isDemo}>
              <p className="history-label">History</p>
              <ul className="event-list">
                {events.map((ev) => (
                  <li key={ev.id} className="event-row event-row-edit">
                    <div className="event-row-top">
                      <select
                        className={`event-status-select status-${ev.status.toLowerCase().replace(' ', '-')}`}
                        value={ev.status}
                        onChange={e => handleEventStatusChange(ev, e.target.value)}
                      >
                        {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <input
                        type="date"
                        className="event-date-input"
                        value={ev.created_at ? ev.created_at.slice(0, 10) : ''}
                        onChange={e => setEvents(prev => prev.map(x => x.id === ev.id ? { ...x, created_at: e.target.value } : x))}
                        onBlur={e => handleEventDateBlur(ev.id, e.target.value)}
                      />
                      {ACTIVE_STAGES.includes(ev.status) && (
                        <div className="next-step-switch" role="group" aria-label={`${ev.status} round`}>
                          <button
                            type="button"
                            className={!ev.waiting ? 'active' : ''}
                            aria-pressed={!ev.waiting}
                            onClick={() => handleEventWaiting(ev, false)}
                          >To do</button>
                          <button
                            type="button"
                            className={ev.waiting ? 'active' : ''}
                            aria-pressed={Boolean(ev.waiting)}
                            onClick={() => handleEventWaiting(ev, true)}
                          >Waiting</button>
                        </div>
                      )}
                      {!isDemo && (
                        <button
                          type="button"
                          className="btn-delete-event"
                          onClick={() => handleDeleteEvent(ev.id)}
                          aria-label="Remove event"
                        >✕</button>
                      )}
                    </div>
                    <input
                      type="text"
                      className="event-notes-input"
                      placeholder="Notes (optional)"
                      value={ev.notes || ''}
                      onChange={e => setEvents(prev => prev.map(x => x.id === ev.id ? { ...x, notes: e.target.value } : x))}
                      onBlur={e => handleEventNotesBlur(ev.id, e.target.value)}
                    />
                  </li>
                ))}
              </ul>

              {eventError && <p className="error-msg">{eventError}</p>}

              {isDemo ? null : showAddEvent ? (
                <div className="add-event-form">
                  <div className="event-row-top">
                    <select
                      className={`event-status-select status-${newEvent.status.toLowerCase().replace(' ', '-')}`}
                      value={newEvent.status}
                      onChange={e => setNewEvent(p => ({ ...p, status: e.target.value }))}
                    >
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input
                      type="date"
                      className="event-date-input"
                      value={newEvent.created_at}
                      onChange={e => setNewEvent(p => ({ ...p, created_at: e.target.value }))}
                    />
                    <button type="button" className="btn-add-event-confirm" onClick={handleAddEvent}>Add</button>
                    <button type="button" className="btn-delete-event" onClick={() => setShowAddEvent(false)}>✕</button>
                  </div>
                  <input
                    type="text"
                    className="event-notes-input"
                    placeholder="Notes (optional)"
                    value={newEvent.notes}
                    onChange={e => setNewEvent(p => ({ ...p, notes: e.target.value }))}
                  />
                </div>
              ) : (
                <button type="button" className="btn-add-exp" onClick={openAddEvent}>
                  + Add event
                </button>
              )}
            </fieldset>
          )}

          {isEditing ? (
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={handleBack}>← Back</button>
            </div>
          ) : (
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={goBack}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={loading || isDemo}>
                {loading ? 'Saving…' : 'Add application'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
