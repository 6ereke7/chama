import { NavLink } from 'react-router'
import styles from './AdminNavigation.module.css'

export function AdminNavigation() {
  return (
    <nav className={styles.nav} aria-label="Admin navigation">
      <NavLink end to="/admin">Dashboard</NavLink>
      <NavLink to="/admin/products">Products</NavLink>
      <NavLink to="/admin/orders">Orders</NavLink>
    </nav>
  )
}
