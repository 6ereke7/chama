import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { TextField } from '../components/TextField'
import { demoSignInHint } from '../../data/demoAuth'
import { useAuth } from '../contexts/useAuth'
import styles from './AuthPage.module.css'

interface RedirectState {
  from?: { pathname?: string }
}

export function SignInPage() {
  const { user, users, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/account'} replace />

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const message = signIn(email, password)
    setBusy(false)
    if (message) {
      setError(message)
      return
    }
    const from = (location.state as RedirectState | null)?.from?.pathname
    const signedInUser = users.find((candidate) => candidate.email.toLowerCase() === email.trim().toLowerCase())
    const defaultPath = signedInUser?.role === 'admin' ? '/admin' : '/account'
    navigate(from && from !== '/sign-in' ? from : defaultPath, { replace: true })
  }

  return (
    <div className={styles.page}>
      <section className={styles.panel} aria-labelledby="sign-in-title">
        <p className={styles.eyebrow}>Welcome back</p>
        <h1 id="sign-in-title">Sign in</h1>
        <p className={styles.intro}>Sign in to keep your cart with you and continue shopping.</p>
        <form className={styles.form} onSubmit={handleSubmit}>
          <TextField
            autoComplete="email"
            label="Email address"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
          <TextField
            autoComplete="current-password"
            label="Password"
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <Button type="submit" isLoading={busy} loadingLabel="Signing in">
            Sign in
          </Button>
        </form>
        <p className={styles.hint}>{demoSignInHint}</p>
        <p className={styles.switch}>New to Chama? <Link to="/sign-up">Create an account</Link></p>
      </section>
    </div>
  )
}
