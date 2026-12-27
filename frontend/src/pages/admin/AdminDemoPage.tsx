import { useState } from 'react'
import { Button } from '../../components/Button'
import { AdminNavigation } from '../../components/admin/AdminNavigation'
import { useAuth } from '../../hooks/useAuth'
import { useNavigate } from 'react-router'
import styles from '../AccountPage.module.css'

export function AdminDemoPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')

  return (
    <section className={styles.page}>
      <p className={styles.eyebrow}>Demo administration</p>
      <h1>Welcome, {user?.name}.</h1>
      <p className={styles.description}>Manage the demo catalogue, stock, and order progress.</p>
      <AdminNavigation />
      {error ? <p role="alert">{error}</p> : null}
      <div className={styles.actions}>
        <Button onClick={async () => {
          const message = await signOut()
          if (message) {
            setError(message)
            return
          }
          navigate('/', { replace: true })
        }} type="button" variant="secondary">Sign out</Button>
      </div>
    </section>
  )
}
