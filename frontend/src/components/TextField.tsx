import type { InputHTMLAttributes } from 'react'
import styles from './TextField.module.css'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
}

export function TextField({ label, error, id, ...props }: TextFieldProps) {
  const fieldId = id ?? props.name
  const errorId = error && fieldId ? `${fieldId}-error` : undefined

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={fieldId}>{label}</label>
      <input
        {...props}
        id={fieldId}
        className={styles.input}
        aria-invalid={Boolean(error)}
        aria-describedby={errorId}
      />
      {error && <span className={styles.error} id={errorId}>{error}</span>}
    </div>
  )
}
