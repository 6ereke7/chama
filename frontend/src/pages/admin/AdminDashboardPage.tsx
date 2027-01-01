import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { LuDownload } from 'react-icons/lu'
import { getReport, type Report, type SalesDay } from '../../api/admin'
import { AdminNavigation } from '../../components/admin/AdminNavigation'
import { RevenueChart } from '../../components/admin/RevenueChart'
import { Button } from '../../components/Button'
import { PageState } from '../../components/PageState'
import { formatPrice } from '../../lib/currency'
import { requestError } from '../../lib/requestError'
import styles from './AdminPage.module.css'
import dash from './Dashboard.module.css'

const ranges = [7, 30, 90]

function change(current: number, previous: number): string {
  if (previous === 0) return current === 0 ? 'No sales in either period' : 'No sales the period before'
  const percent = Math.round(((current - previous) / previous) * 100)
  return `${percent > 0 ? '▲ ' : percent < 0 ? '▼ ' : ''}${Math.abs(percent)}% vs previous period`
}

function downloadCsv(daily: SalesDay[]) {
  const rows = daily.map((day) => `${day.date},${day.orders},${(day.revenueSantim / 100).toFixed(2)}`)
  const url = URL.createObjectURL(new Blob([['date,orders,revenue_etb', ...rows].join('\n')], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `chama-revenue-${daily[0]?.date}-to-${daily.at(-1)?.date}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export function AdminDashboardPage() {
  const [days, setDays] = useState(30)
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getReport(days)
      .then((result) => { if (!cancelled) { setReport(result); setError('') } })
      .catch((failure: unknown) => { if (!cancelled) setError(requestError(failure)) })
    return () => { cancelled = true }
  }, [days])

  const average = report && report.current.orders > 0 ? report.current.revenueSantim / report.current.orders : 0
  const topMax = report?.topProducts[0]?.revenueSantim ?? 0
  const toShip = (report?.statusCounts.paid ?? 0) + (report?.statusCounts.processing ?? 0)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Admin</p>
          <h1>Dashboard</h1>
        </div>
        <AdminNavigation />
      </header>

      <div className={dash.toolbar}>
        <div className={dash.ranges} role="group" aria-label="Report period">
          {ranges.map((range) => (
            <button aria-pressed={days === range} className={dash.range} key={range} onClick={() => setDays(range)} type="button">
              {range} days
            </button>
          ))}
        </div>
        <Button disabled={!report} icon={<LuDownload aria-hidden="true" />} onClick={() => report && downloadCsv(report.daily)} type="button" variant="secondary">
          Export CSV
        </Button>
      </div>

      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {!report && !error ? <PageState kind="loading" title="Loading report" message="Adding up your sales." /> : null}

      {report ? (
        <>
          {report.statusCounts.needs_review ? (
            <p className={styles.notice}><Link to="/admin/orders?status=needs_review">{report.statusCounts.needs_review} order(s) need review</Link>. They are not counted as revenue.</p>
          ) : null}
          <dl className={dash.tiles}>
            <div className={dash.tile}><dt>Revenue</dt><dd>{formatPrice(report.current.revenueSantim)}</dd><p>{change(report.current.revenueSantim, report.previous.revenueSantim)}</p></div>
            <div className={dash.tile}><dt>Paid orders</dt><dd>{report.current.orders}</dd><p>{change(report.current.orders, report.previous.orders)}</p></div>
            <div className={dash.tile}><dt>Average order</dt><dd>{formatPrice(average)}</dd><p>Includes {formatPrice(report.current.deliveryFeesSantim)} delivery fees in total</p></div>
            <div className={dash.tile}><dt>To fulfil</dt><dd>{toShip}</dd><p><Link to="/admin/orders">Open orders</Link></p></div>
          </dl>

          <section className={dash.panel}>
            <h2>Daily revenue</h2>
            {report.current.orders === 0
              ? <p className={dash.muted}>No paid orders in the last {report.days} days.</p>
              : <RevenueChart daily={report.daily} />}
          </section>

          <div className={dash.columns}>
            <section className={dash.panel}>
              <h2>Top products</h2>
              {report.topProducts.length === 0 ? <p className={dash.muted}>Nothing sold in this period.</p> : (
                <ol className={dash.list}>
                  {report.topProducts.map((product) => (
                    <li key={product.name}>
                      <div className={dash.row}><strong>{product.name}</strong><span>{formatPrice(product.revenueSantim)} · {product.pairs} {product.pairs === 1 ? 'pair' : 'pairs'}</span></div>
                      <div className={dash.meter} aria-hidden="true"><span style={{ width: `${(product.revenueSantim / topMax) * 100}%` }} /></div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <section className={dash.panel}>
              <h2>Low stock</h2>
              <p className={dash.muted}>{report.lowStock.length} sizes sold out or down to the last pair</p>
              <ul className={`${dash.list} ${dash.scroll}`} tabIndex={0}>
                {report.lowStock.map((item) => (
                  <li className={dash.row} key={`${item.productId}-${item.colour}-${item.size}`}>
                    <Link to={`/admin/products/${item.productId}`}>{item.name} · {item.colour} · EU {item.size}</Link>
                    <span>{item.available === 0 ? 'Sold out' : `${item.available} left`}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      ) : null}
    </div>
  )
}
