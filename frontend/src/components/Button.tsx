import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './Button.module.css'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  icon?: ReactNode
  isLoading?: boolean
  loadingLabel?: string
  variant?: 'primary' | 'secondary' | 'text'
}

export function Button({
  children,
  icon,
  isLoading = false,
  loadingLabel,
  variant = 'primary',
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`${styles.button} ${styles[variant]} ${className}`.trim()}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      {...props}
    >
      {isLoading ? <span className={styles.spinner} aria-hidden="true" /> : icon}
      <span aria-hidden={isLoading && Boolean(loadingLabel)}>{children}</span>
      {isLoading && loadingLabel ? <span className={styles.srOnly}>{loadingLabel}</span> : null}
    </button>
  )
}
