import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { TextField } from '../components/TextField'
import { useAuth } from '../contexts/useAuth'
import styles from './AuthPage.module.css'

export function SignUpPage() {
  const { user, signUp } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/account'} replace />

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const message = signUp(name, email, password)
    setBusy(false)
    if (message) {
      setError(message)
      return
    }
    navigate('/account', { replace: true })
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
          <Button type="submit" isLoading={busy} loadingLabel="Creating account">
            Create account
          </Button>
        </form>
        <p className={styles.hint}>This is a frontend-only demo. Your profile stays in this browser; password authentication is not enabled.</p>
        <p className={styles.switch}>Already have an account? <Link to="/sign-in">Sign in</Link></p>
      </section>
    </div>
  )
}
