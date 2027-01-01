import { useState } from 'react'
import type { SalesDay } from '../../api/admin'
import { formatPrice } from '../../lib/currency'
import styles from './RevenueChart.module.css'

const dateLabel = (date: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(date))

/** Round up to 1, 2 or 5 times a power of ten. */
function niceMax(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value))
  return ([1, 2, 5, 10].find((step) => step * power >= value) ?? 10) * power
}

export function RevenueChart({ daily }: { daily: SalesDay[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(Math.max(...daily.map((day) => day.revenueSantim), 1))
  const day = active === null ? null : daily[active]

  return (
    <figure className={styles.figure}>
      <p className={styles.readout} aria-live="polite">
        {day ? `${dateLabel(day.date)}: ${formatPrice(day.revenueSantim)}, ${day.orders} order(s)` : 'Point at or tab to a bar for details.'}
      </p>
      <div className={styles.chart}>
        <div className={styles.axis} aria-hidden="true">
          <span>{formatPrice(max)}</span><span>{formatPrice(max / 2)}</span><span>0</span>
        </div>
        <div className={styles.plot} onMouseLeave={() => setActive(null)}>
          {daily.map((item, index) => (
            <button
              aria-label={`${dateLabel(item.date)}: ${formatPrice(item.revenueSantim)}, ${item.orders} orders`}
              className={styles.column}
              key={item.date}
              onBlur={() => setActive(null)}
              onFocus={() => setActive(index)}
              onMouseEnter={() => setActive(index)}
              type="button"
            >
              <span className={styles.bar} style={{ height: `${(item.revenueSantim / max) * 100}%` }} />
            </button>
          ))}
        </div>
      </div>
      <div className={styles.dates} aria-hidden="true">
        <span>{dateLabel(daily[0]!.date)}</span>
        <span>{dateLabel(daily[Math.floor(daily.length / 2)]!.date)}</span>
        <span>{dateLabel(daily.at(-1)!.date)}</span>
      </div>
    </figure>
  )
}
