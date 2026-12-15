import { useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { WishlistGridSection } from '../../components/account'
import { svcEase } from '../../styles/motion'

/**
 * Customer Account Wishlist sub-page connected to global WishlistContext & CartContext.
 */
export function AccountWishlistPage() {
  const prefersReducedMotion = Boolean(useReducedMotion())

  useEffect(() => {
    document.title = 'My Wishlist | Sakharkar Vision Care'
  }, [])

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: svcEase }}
    >
      <WishlistGridSection compactHeader />
    </motion.div>
  )
}
