import { motion, useReducedMotion, type Variants } from "motion/react";
import type { ReactNode } from "react";

/**
 * Decisive, stealth-glide easing curve inspired by tactical HUD transitions.
 */
export const TACTICAL_EASE = [0.22, 1, 0.36, 1] as const;

export const TACTICAL_VIEWPORT = {
  once: true,
  amount: 0.2,
} as const;

const staggerContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.06,
    },
  },
};

const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: TACTICAL_EASE,
    },
  },
};

export function TacticalReveal({
  children,
  className,
  delay = 0,
  y = 18,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={TACTICAL_VIEWPORT}
      transition={{ duration: 0.55, delay, ease: TACTICAL_EASE }}
    >
      {children}
    </motion.div>
  );
}

export function TacticalStagger({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      variants={staggerContainerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={TACTICAL_VIEWPORT}
    >
      {children}
    </motion.div>
  );
}

export function TacticalCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <article className={className}>{children}</article>;
  }

  return (
    <motion.article
      className={className}
      variants={staggerItemVariants}
      whileHover={{ y: -4, transition: { duration: 0.2, ease: TACTICAL_EASE } }}
      whileTap={{ scale: 0.99 }}
    >
      {children}
    </motion.article>
  );
}

export function TacticalBeacon() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <span className="relative inline-flex h-2 w-2" aria-hidden="true">
      {!shouldReduceMotion && (
        <motion.span
          className="absolute inline-flex h-full w-full rounded-full bg-bat-gold"
          animate={{ scale: [1, 2.2, 1], opacity: [0.75, 0, 0.75] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      <span className="relative inline-flex h-2 w-2 rounded-full bg-bat-gold" />
    </span>
  );
}
