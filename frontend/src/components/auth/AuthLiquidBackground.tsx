import { motion, useReducedMotion } from 'framer-motion'

/**
 * Continuously flowing organic liquid-wave and caustic light backdrop
 * engineered strictly in Deep Navy (#101B2D), Teal (#2D8C87), Muted Gold (#C6A46A),
 * and Ivory (#F7F5F0) so motion reads unmistakably through the crystal-glass card.
 */
export function AuthLiquidBackground() {
  const prefersReducedMotion = Boolean(useReducedMotion())

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden bg-navy"
    >
      {/* Rich Deep Navy Base Canvas */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,#172842_0%,#101B2D_55%,#09111D_100%)]" />

      {/* Center-Stage Flowing Teal Liquid Mass (Passes behind upper/center glass card) */}
      <motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: ['-12%', '16%', '-8%', '-12%'],
                y: ['-6%', '10%', '-10%', '-6%'],
                scale: [1, 1.16, 0.94, 1],
                borderRadius: [
                  '42% 58% 64% 36% / 44% 38% 62% 56%',
                  '58% 42% 38% 62% / 56% 62% 38% 44%',
                  '48% 52% 56% 44% / 38% 54% 46% 62%',
                  '42% 58% 64% 36% / 44% 38% 62% 56%',
                ],
              }
        }
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-[8%] left-[12%] h-[32rem] w-[36rem] bg-[radial-gradient(circle_at_35%_35%,rgba(247,245,240,0.34)_0%,rgba(45,140,135,0.62)_38%,rgba(45,140,135,0.16)_72%,transparent_100%)] blur-[56px]"
      />

      {/* Counter-Flowing Muted Gold Liquid Mass (Passes behind lower/right glass card) */}
      <motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: ['14%', '-16%', '10%', '14%'],
                y: ['8%', '-12%', '6%', '8%'],
                scale: [1.06, 0.92, 1.14, 1.06],
                borderRadius: [
                  '56% 44% 40% 60% / 52% 44% 56% 48%',
                  '38% 62% 58% 42% / 46% 58% 42% 54%',
                  '52% 48% 44% 56% / 60% 38% 62% 40%',
                  '56% 44% 40% 60% / 52% 44% 56% 48%',
                ],
              }
        }
        transition={{
          duration: 14,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute right-[10%] bottom-[10%] h-[30rem] w-[34rem] bg-[radial-gradient(circle_at_60%_55%,rgba(247,245,240,0.28)_0%,rgba(198,164,106,0.56)_38%,rgba(198,164,106,0.14)_72%,transparent_100%)] blur-[58px]"
      />

      {/* Luminous Ivory-Teal Caustic Ribbon Sweeping Directly Behind Card Center */}
      <motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: ['-24%', '22%', '-24%'],
                y: ['6%', '-10%', '6%'],
                rotate: [-8, 10, -8],
              }
        }
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-[28%] left-1/2 h-[18rem] w-[46rem] -translate-x-1/2 rounded-full bg-[linear-gradient(95deg,transparent_0%,rgba(45,140,135,0.45)_30%,rgba(247,245,240,0.28)_50%,rgba(198,164,106,0.42)_70%,transparent_100%)] blur-[44px]"
      />

      {/* Seamless Double-Width Flowing Liquid Wave Ribbons */}
      <motion.svg
        viewBox="0 0 2880 900"
        preserveAspectRatio="none"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: ['0%', '-50%'],
              }
        }
        transition={{
          duration: 14,
          repeat: Infinity,
          ease: 'linear',
        }}
        className="absolute inset-y-0 left-0 h-full w-[200%] opacity-85"
      >
        <defs>
          <linearGradient id="svc-liquid-teal" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2D8C87" stopOpacity="0.18" />
            <stop offset="25%" stopColor="#2D8C87" stopOpacity="0.46" />
            <stop offset="50%" stopColor="#C6A46A" stopOpacity="0.28" />
            <stop offset="75%" stopColor="#2D8C87" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#2D8C87" stopOpacity="0.18" />
          </linearGradient>
        </defs>
        <path
          d="M0,450 C360,310 720,590 1080,450 C1260,380 1350,415 1440,450 C1800,310 2160,590 2520,450 C2700,380 2790,415 2880,450 L2880,900 L0,900 Z"
          fill="url(#svc-liquid-teal)"
        />
        <path
          d="M0,450 C360,310 720,590 1080,450 C1260,380 1350,415 1440,450 C1800,310 2160,590 2520,450 C2700,380 2790,415 2880,450"
          fill="none"
          stroke="#F7F5F0"
          strokeOpacity="0.34"
          strokeWidth="2"
        />
      </motion.svg>

      <motion.svg
        viewBox="0 0 2880 900"
        preserveAspectRatio="none"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: ['-50%', '0%'],
              }
        }
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: 'linear',
        }}
        className="absolute inset-y-0 left-0 h-full w-[200%] opacity-80"
      >
        <defs>
          <linearGradient id="svc-liquid-gold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C6A46A" stopOpacity="0.14" />
            <stop offset="25%" stopColor="#C6A46A" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#2D8C87" stopOpacity="0.22" />
            <stop offset="75%" stopColor="#C6A46A" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#C6A46A" stopOpacity="0.14" />
          </linearGradient>
        </defs>
        <path
          d="M0,560 C360,680 720,430 1080,560 C1260,625 1350,590 1440,560 C1800,680 2160,430 2520,560 C2700,625 2790,590 2880,560 L2880,900 L0,900 Z"
          fill="url(#svc-liquid-gold)"
        />
        <path
          d="M0,560 C360,680 720,430 1080,560 C1260,625 1350,590 1440,560 C1800,680 2160,430 2520,560 C2700,625 2790,590 2880,560"
          fill="none"
          stroke="#C6A46A"
          strokeOpacity="0.48"
          strokeWidth="1.75"
        />
      </motion.svg>

      {/* Subtle Upper Specular Horizon Crest */}
      <motion.svg
        viewBox="0 0 2880 900"
        preserveAspectRatio="none"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: ['0%', '-50%'],
              }
        }
        transition={{
          duration: 24,
          repeat: Infinity,
          ease: 'linear',
        }}
        className="absolute inset-y-0 left-0 h-full w-[200%] opacity-65"
      >
        <path
          d="M0,290 C360,210 720,370 1080,290 C1260,250 1350,270 1440,290 C1800,210 2160,370 2520,290 C2700,250 2790,270 2880,290"
          fill="none"
          stroke="#F7F5F0"
          strokeOpacity="0.24"
          strokeWidth="1.25"
        />
      </motion.svg>
    </div>
  )
}
