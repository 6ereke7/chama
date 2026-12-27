import { createContext } from 'react'
import type { CatalogProduct } from '../api/products'
import type { Product, ProductImage, User, Variant } from '../types/domain'

export interface CatalogContextValue {
  products: Product[]
  productImages: ProductImage[]
  variants: Variant[]
  syncProduct: (product: CatalogProduct) => void
  saveProduct: (user: User, product: Product, imageUrl: string, imageAlt: string) => string | null
  createVariant: (user: User, variant: Omit<Variant, 'id' | 'reserved'>) => string | null
  updateVariant: (user: User, variant: Variant) => string | null
  setVariantActive: (user: User, variantId: string, active: boolean) => string | null
  setProductActive: (user: User, productId: string, active: boolean) => string | null
}

export const CatalogContext = createContext<CatalogContextValue | null>(null)
