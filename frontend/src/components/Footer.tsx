import { Link } from 'react-router'
import { TibebBand } from './brand/Tibeb'
import styles from './Footer.module.css'

export function Footer() {
  return (
    <footer className={styles.footer}>
      <TibebBand />
      <div className={styles.inner}>
        <div>
          <img className={styles.logo} src="/logo-on-dark.svg" alt="Chama" />
          <p>Local shoes, thoughtfully chosen.</p>
        </div>
        <nav aria-label="Footer">
          <Link to="/">Shop</Link>
          <Link to="/cart">Your bag</Link>
          <Link to="/orders">Your orders</Link>
        </nav>
        <p className={styles.note}>A portfolio project. No real sales are made.</p>
      </div>
    </footer>
  )
}
