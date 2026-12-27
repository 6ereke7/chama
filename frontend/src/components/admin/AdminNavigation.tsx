import { Link } from 'react-router'
import styles from './AdminNavigation.module.css'

export function AdminNavigation() {
  return (
    <nav className={styles.nav} aria-label="Admin navigation">
      <Link to="/admin">Dashboard</Link>
      <Link to="/admin/products">Products and stock</Link>
      <Link to="/admin/orders">Orders</Link>
    </nav>
  )
}
