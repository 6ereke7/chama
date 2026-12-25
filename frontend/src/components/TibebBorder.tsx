import styles from './TibebBorder.module.css'

export function TibebBorder() {
  return (
    <svg className={styles.border} viewBox="0 0 1200 10" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 5h48l6-4 6 8 6-8 6 8 6-8 6 8 6-8 6 4h48l6-4 6 8 6-8 6 8 6-8 6 8 6-8 6 4h48" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M240 5h960" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.45" />
    </svg>
  )
}
