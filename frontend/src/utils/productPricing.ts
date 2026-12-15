import type { Product } from '../types/product'

export function getEffectivePrice(product: Product): number {
  return product.discountPriceInr ?? product.priceInr
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}
