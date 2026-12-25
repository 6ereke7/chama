import { TibebBorder } from './TibebBorder'
import styles from './Footer.module.css'

export function Footer() {
  return (
    <footer className={styles.footer}>
      <TibebBorder />
      <div className={styles.inner}>
        <span className={styles.brand}>Chama <span className={styles.amharic} lang="am">ጫማ</span></span>
        <span>Local shoes, thoughtfully chosen.</span>
      </div>
    </footer>
  )
}
