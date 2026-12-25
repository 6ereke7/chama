import { CURRENCY } from '../../data/constants'

const formatter = new Intl.NumberFormat('en-ET', {
  style: 'currency',
  currency: CURRENCY,
  maximumFractionDigits: 0,
})

export function formatPrice(priceSantim: number): string {
  return formatter.format(priceSantim / 100)
}
