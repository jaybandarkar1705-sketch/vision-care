import type { Transition, Variants } from 'framer-motion'

export const svcEase: [number, number, number, number] = [0.22, 1, 0.36, 1]

export const svcTransitionFast: Transition = {
  duration: 0.18,
  ease: svcEase,
}

export const svcTransitionBase: Transition = {
  duration: 0.35,
  ease: svcEase,
}

export const svcTransitionSlow: Transition = {
  duration: 0.55,
  ease: svcEase,
}

export const fadeUpVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 16,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: svcTransitionBase,
  },
}

export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
    },
  },
}
