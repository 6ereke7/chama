import { useState, type ImgHTMLAttributes } from 'react'
import { Motif } from '../brand/Tibeb'
import styles from './ProductImage.module.css'

/** An image that shows a placeholder when the file is missing (e.g. an upload lost on restart). */
export function ProductImage({ src, alt = '', className = '', ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const [failedSrc, setFailedSrc] = useState<string>()
  if (!src || failedSrc === src) {
    return (
      <span className={`${styles.placeholder} ${className}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        <Motif />
      </span>
    )
  }
  return <img {...props} alt={alt} className={className} src={src} onError={() => setFailedSrc(src)} />
}
