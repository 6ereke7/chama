import type { Variant } from '../src/types/domain'

export const variants: Variant[] = [
  { id: 'variant-abay-black-39', productId: 'product-abay', size: 39, colour: 'Black', stock: 4, reserved: 1, active: true },
  { id: 'variant-abay-black-40', productId: 'product-abay', size: 40, colour: 'Black', stock: 3, reserved: 1, active: true },
  { id: 'variant-abay-black-41', productId: 'product-abay', size: 41, colour: 'Black', stock: 2, reserved: 2, active: true },
  { id: 'variant-abay-sand-40', productId: 'product-abay', size: 40, colour: 'Sand', stock: 5, reserved: 0, active: true },
  { id: 'variant-abay-sand-41', productId: 'product-abay', size: 41, colour: 'Sand', stock: 2, reserved: 0, active: true },
  { id: 'variant-enkoy-white-39', productId: 'product-enkoy', size: 39, colour: 'White', stock: 6, reserved: 0, active: true },
  { id: 'variant-enkoy-white-40', productId: 'product-enkoy', size: 40, colour: 'White', stock: 2, reserved: 1, active: true },
  { id: 'variant-enkoy-olive-41', productId: 'product-enkoy', size: 41, colour: 'Olive', stock: 3, reserved: 0, active: true },
  { id: 'variant-shewa-brown-40', productId: 'product-shewa', size: 40, colour: 'Brown', stock: 0, reserved: 0, active: true },
  { id: 'variant-shewa-brown-42', productId: 'product-shewa', size: 42, colour: 'Brown', stock: 3, reserved: 0, active: true },
  { id: 'variant-tana-navy-41', productId: 'product-tana', size: 41, colour: 'Navy', stock: 4, reserved: 0, active: true },
]

export function getAvailableStock(variant: Variant): number {
  return variant.stock - variant.reserved
}
