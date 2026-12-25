import { Button } from '../components/Button'
import { useAuth } from '../contexts/useAuth'
import { useNavigate } from 'react-router'
import { Link } from 'react-router'
import styles from './AccountPage.module.css'
import adminStyles from './AdminPage.module.css'

export function AdminDemoPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  return (
    <section className={styles.page}>
      <p className={styles.eyebrow}>Demo administration</p>
      <h1>Welcome, {user?.name}.</h1>
      <p className={styles.description}>Manage the demo catalogue, stock, and order progress.</p>
      <nav className={adminStyles.nav} aria-label="Admin sections">
        <Link to="/admin/products">Products and stock</Link>
        <Link to="/admin/orders">Orders</Link>
      </nav>
      <div className={styles.actions}>
        <Button onClick={() => {
          signOut()
          navigate('/', { replace: true })
        }} type="button" variant="secondary">Sign out</Button>
      </div>
    </section>
  )
}
