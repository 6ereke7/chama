import { useId } from 'react'
import styles from './Brand.module.css'

/** Full-width woven band, inspired by the borders on traditional cloth. Decorative. */
export function TibebBand() {
  const id = useId()
  return (
    <svg className={styles.band} aria-hidden="true" focusable="false">
      <defs>
        <pattern id={id} width="48" height="32" patternUnits="userSpaceOnUse">
          <rect width="48" height="32" className={styles.ground} />
          <path d="M0 1.5h48M0 30.5h48" className={styles.greenLine} />
          <path d="M0 5h48M0 27h48" className={styles.goldLine} />
          <path d="M24 7l9 9-9 9-9-9z" className={styles.red} />
          <path d="M24 11.500l4.500 4.500-4.500 4.500-4.500-4.500z" className={styles.gold} />
          <path d="M22.500 14.500h3v3h-3z" className={styles.green} />
          <path d="M0 11l5 5-5 5zM48 11l-5 5 5 5z" className={styles.green} />
          <path d="M9 14.500h2.500V12h1.500v2.500h2.500V16H13v2.500h-1.500V16H9zM33 14.500h2.500V12H37v2.500h2.500V16H37v2.500h-1.500V16H33z" className={styles.red} />
        </pattern>
      </defs>
      <rect width="100%" height="32" fill={`url(#${id})`} />
    </svg>
  )
}

/** Three small diamonds from the band, used as a divider and in empty states. */
export function Motif({ className = '' }: { className?: string }) {
  return (
    <svg className={`${styles.motif} ${className}`} viewBox="0 0 64 16" aria-hidden="true" focusable="false">
      <path d="M10 3l5 5-5 5-5-5z" className={styles.green} />
      <path d="M32 0l8 8-8 8-8-8z" className={styles.red} />
      <path d="M32 4.500l3.500 3.500-3.500 3.500-3.500-3.500z" className={styles.gold} />
      <path d="M54 3l5 5-5 5-5-5z" className={styles.green} />
    </svg>
  )
}

/** A jebena (coffee pot) and cup. */
export function Jebena() {
  return (
    <svg className={styles.jebena} viewBox="0 0 120 100" aria-hidden="true" focusable="false">
      <path d="M44 14h12l-2 22c12 5 20 15 20 28 0 16-11 26-24 26S26 80 26 64c0-13 8-23 20-28z" className={styles.pot} />
      <path d="M46 20c-20 2-26 18-18 34M72 54l18-22" className={styles.handle} />
      <path d="M38 66h24" className={styles.goldLine} />
      <path d="M84 74h22l-4 16H88z" className={styles.red} />
      <path d="M92 66c-4-5 4-7 0-13M101 66c-4-5 4-7 0-13" className={styles.steam} />
    </svg>
  )
}
