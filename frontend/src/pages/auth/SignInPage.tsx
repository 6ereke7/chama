import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { PageState } from '../../components/PageState'
import { TextField } from '../../components/TextField'
import { useAuth } from '../../hooks/useAuth'
import styles from './AuthPage.module.css'

interface RedirectState {
  from?: { pathname?: string }
}

export function SignInPage() {
  const { user, isLoading, initializationError, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/account'} replace />
  if (isLoading) return <PageState kind="loading" title="Checking your session" message="Connecting securely to your account." />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await signIn(email, password)
      if ('error' in result) {
        setError(result.error)
        return
      }
      const from = (location.state as RedirectState | null)?.from?.pathname
      const defaultPath = result.user.role === 'admin' ? '/admin' : '/account'
      navigate(from && from !== '/sign-in' ? from : defaultPath, { replace: true })
    } finally {
      setBusy(false)
    }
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
          {!error && initializationError ? <p className={styles.error} role="alert">{initializationError}</p> : null}
          <Button type="submit" isLoading={busy} loadingLabel="Signing in">
            Sign in
          </Button>
        </form>
        <p className={styles.hint}>Sign in with the account registered on the Chama backend.</p>
        <p className={styles.switch}>New to Chama? <Link to="/sign-up">Create an account</Link></p>
      </section>
    </div>
  )
}
