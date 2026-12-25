import type { Product, Variant } from '../types/domain'

export interface ProductFilters {
  size?: number
  colour?: string
  minimumPriceSantim?: number
  maximumPriceSantim?: number
}

export function filterProducts(
  products: Product[],
  availableVariants: Variant[],
  filters: ProductFilters,
): Product[] {
  return products.filter((product) => {
    const productVariants = availableVariants.filter((variant) => variant.productId === product.id)
    if (
      (filters.size !== undefined || filters.colour)
      && !productVariants.some((variant) => (
        (filters.size === undefined || variant.size === filters.size)
        && (!filters.colour || variant.colour === filters.colour)
      ))
    ) return false

    if (
      filters.minimumPriceSantim !== undefined
      && product.priceSantim < filters.minimumPriceSantim
    ) return false
    if (
      filters.maximumPriceSantim !== undefined
      && product.priceSantim > filters.maximumPriceSantim
    ) return false
    return true
  })
}
