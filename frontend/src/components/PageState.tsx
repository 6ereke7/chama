import { Motif } from './brand/Tibeb'
import styles from './PageState.module.css'

interface PageStateProps {
  title: string
  message: string
  kind?: 'loading' | 'empty' | 'error'
}

export function PageState({ title, message, kind = 'empty' }: PageStateProps) {
  return (
    <section className={styles.state} role={kind === 'error' ? 'alert' : 'status'}>
      {kind === 'loading' ? (
        <div className={styles.loading} aria-hidden="true">
          <span className={styles.skeletonHeading} />
          <span className={styles.skeletonLine} />
          <span className={styles.skeletonLineShort} />
        </div>
      ) : null}
      <div className={kind === 'loading' ? styles.loadingText : undefined}>
        <Motif className={`${styles.motif} ${kind === 'loading' ? styles.pulse : ''}`} />
        <h2 className={styles.title}>{title}</h2>
        <p>{message}</p>
      </div>
    </section>
  )
}
