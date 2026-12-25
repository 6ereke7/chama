import type { CartItem, User } from '../src/types/domain'

export function mergeGuestCartItems(
  items: CartItem[],
  user: User,
  getAvailableQuantity: (variantId: string) => number,
  createId: () => string,
): CartItem[] {
  const guestItems = items.filter((item) => item.userId === null)
  const accountItems = items.filter((item) => item.userId === user.id)
  const otherItems = items.filter((item) => item.userId !== null && item.userId !== user.id)
  const mergedAccountItems = accountItems.map((item) => ({
    ...item,
    quantity: Math.min(item.quantity, getAvailableQuantity(item.variantId)),
  })).filter((item) => item.quantity > 0)

  for (const guestItem of guestItems) {
    const existing = mergedAccountItems.find((item) => item.variantId === guestItem.variantId)
    const quantity = Math.min(
      guestItem.quantity + (existing?.quantity ?? 0),
      getAvailableQuantity(guestItem.variantId),
    )
    if (quantity < 1) continue
    if (existing) {
      existing.quantity = quantity
    } else {
      mergedAccountItems.push({
        ...guestItem,
        id: createId(),
        userId: user.id,
        quantity,
      })
    }
  }

  return [...otherItems, ...mergedAccountItems]
}
