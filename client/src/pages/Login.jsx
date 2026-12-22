import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [demoError, setDemoError] = useState('')
  const [demoLoading, setDemoLoading] = useState(false)

  const { login } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault() // prevent browser from reloading the page on form submit
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      const data = await res.json()

      // fetch only throws on network failure — a 401 response still resolves
      // so we must check res.ok (true for 200-299) to detect API errors
      if (!res.ok) {
        setError(data.error || 'Login failed')
        return
      }

      login(data.token, data.user)
      navigate('/')
    } catch {
      setError('Network error — is the server running?')
    } finally {
      // finally always runs, even if we returned early above
      setLoading(false)
    }
  }

  // One click into the shared read-only demo account
  async function handleDemo() {
    setDemoError('')
    setDemoLoading(true)
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setDemoError(data.error || 'Could not open the demo')
        return
      }
      login(data.token, data.user)
      navigate('/')
    } catch {
      setDemoError('Could not reach the server. Please try again in a minute.')
    } finally {
      setDemoLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="demo-intro">
          <p className="demo-title">Job Tracker</p>
          <p className="demo-text">Keeps track of job applications, from applying to an offer.</p>
          <button type="button" className="btn-primary btn-demo" onClick={handleDemo} disabled={demoLoading || loading}>
            {demoLoading ? 'Opening the demo…' : 'Try the demo'}
          </button>
          <p className="demo-text" aria-live="polite">
            {demoLoading
              ? 'The server can take up to a minute to wake up.'
              : 'No account needed. The applications in it are made up.'}
          </p>
          {demoError && <p className="error-msg">{demoError}</p>}
        </div>

        <h1>Sign in</h1>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            {/* htmlFor links the label to the input — clicking the label focuses the input */}
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>
          {/* only renders if error is a non-empty string */}
          {error && <p className="error-msg">{error}</p>}
          <button type="submit" className="btn-secondary btn-sign-in" disabled={loading || demoLoading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          No account? <Link to="/register">Register</Link>
        </p>
      </div>
    </div>
  )
}
