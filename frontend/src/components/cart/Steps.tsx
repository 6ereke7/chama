import styles from './Steps.module.css'

const steps = ['Bag', 'Delivery', 'Payment']

export function Steps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className={styles.steps} aria-label="Checkout progress">
      {steps.map((step, index) => (
        <li aria-current={index + 1 === current ? 'step' : undefined} className={index + 1 <= current ? styles.reached : ''} key={step}>
          <span><b>{index + 1}</b></span>{step}
        </li>
      ))}
    </ol>
  )
}
