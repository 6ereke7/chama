import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { PageState } from '../../components/PageState'
import { TextField } from '../../components/TextField'
import { useAuth } from '../../hooks/useAuth'
import styles from './AuthPage.module.css'

export function SignUpPage() {
  const { user, isLoading, initializationError, signUp } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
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
      const result = await signUp(name, email, password)
      if ('error' in result) {
        setError(result.error)
        return
      }
      navigate('/account', { replace: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.page}>
      <section className={styles.panel} aria-labelledby="sign-up-title">
        <p className={styles.eyebrow}>Make room for a new favourite</p>
        <h1 id="sign-up-title">Create your account</h1>
        <p className={styles.intro}>Your guest cart will be brought along when you join.</p>
        <form className={styles.form} onSubmit={handleSubmit}>
          <TextField
            autoComplete="name"
            label="Full name"
            name="name"
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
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
            autoComplete="new-password"
            label="Password"
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
            type="password"
            value={password}
          />
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          {!error && initializationError ? <p className={styles.error} role="alert">{initializationError}</p> : null}
          <Button type="submit" isLoading={busy} loadingLabel="Creating account">
            Create account
          </Button>
        </form>
        <p className={styles.hint}>Your account is stored by the Chama backend. Passwords are handled by its authentication service.</p>
        <p className={styles.switch}>Already have an account? <Link to="/sign-in">Sign in</Link></p>
      </section>
    </div>
  )
}
