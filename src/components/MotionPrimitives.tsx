import { ReactNode, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, Variants } from 'motion/react';

/**
 * Soft editorial easing curve inspired by Yabes Atelier's fluid motion.
 */
export const ATELIER_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const ATELIER_SPRING = {
  type: 'spring' as const,
  stiffness: 310,
  damping: 26,
  mass: 0.85,
};

interface MotionViewTransitionProps {
  viewKey: string;
  children: ReactNode;
  className?: string;
}

/**
 * Wraps data views, tabs, and filtered categories with a soft fade + slide-up
 * page/tab transition so switching views feels calm and fluid.
 */
export function MotionViewTransition({
  viewKey,
  children,
  className = '',
}: MotionViewTransitionProps) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={viewKey}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.28, ease: ATELIER_EASE }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

type RevealPresence = 'below' | 'visible' | 'above';

interface ScrollRevealSectionProps {
  children: ReactNode;
  className?: string;
  rootMargin?: string;
  delay?: number;
  forceVisible?: boolean;
}

/**
 * Bidirectional scroll-reveal wrapper: keeps an un-transformed outer container
 * observed via IntersectionObserver so tall sections never flicker at edges,
 * smoothly revealing content when scrolled into view and fading it out again
 * when the user leaves the section above or below.
 */
export function ScrollRevealSection({
  children,
  className = '',
  rootMargin = '-6% 0px -10% 0px',
  delay = 0,
  forceVisible = false,
}: ScrollRevealSectionProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [presence, setPresence] = useState<RevealPresence>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'visible';
    }
    return 'below';
  });

  useEffect(() => {
    const el = outerRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPresence('visible');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setPresence('visible');
        } else {
          const isAbove = entry.boundingClientRect.top < window.innerHeight * 0.5;
          setPresence(isAbove ? 'above' : 'below');
        }
      },
      {
        rootMargin,
        threshold: 0.01,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  const effectivePresence = forceVisible ? 'visible' : presence;

  const target =
    effectivePresence === 'visible'
      ? { opacity: 1, y: 0, scale: 1 }
      : effectivePresence === 'above'
        ? { opacity: 0, y: -28, scale: 0.985 }
        : { opacity: 0, y: 40, scale: 0.982 };

  return (
    <div ref={outerRef} className={className}>
      <motion.div
        data-scroll-reveal="true"
        initial={false}
        animate={target}
        transformTemplate={forceVisible ? () => 'none' : undefined}
        transition={{
          duration: forceVisible ? 0.01 : effectivePresence === 'visible' ? 0.68 : 0.44,
          delay: effectivePresence === 'visible' && !forceVisible ? delay : 0,
          ease: ATELIER_EASE,
        }}
        style={{
          pointerEvents: effectivePresence === 'visible' ? 'auto' : 'none',
          ...(forceVisible ? { transform: 'none' } : {}),
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}

interface ScrollRevealHeaderProps {
  kicker: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  className?: string;
  titleClassName?: string;
  descriptionClassName?: string;
}

/**
 * Staggered bidirectional kinetic reveal for section headings & editorial copy.
 * Kicker, headline, and description cascade smoothly into view when scrolled upon
 * and fade cleanly back out when scrolled away.
 */
export function ScrollRevealHeader({
  kicker,
  title,
  description,
  className = '',
  titleClassName = '',
  descriptionClassName = 'max-w-2xl',
}: ScrollRevealHeaderProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [presence, setPresence] = useState<RevealPresence>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'visible';
    }
    return 'below';
  });

  useEffect(() => {
    const el = outerRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPresence('visible');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setPresence('visible');
        } else {
          const isAbove = entry.boundingClientRect.top < window.innerHeight * 0.5;
          setPresence(isAbove ? 'above' : 'below');
        }
      },
      {
        rootMargin: '-6% 0px -10% 0px',
        threshold: 0.04,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isVisible = presence === 'visible';
  const hiddenY = presence === 'above' ? -22 : 32;
  const dur = isVisible ? 0.72 : 0.4;

  return (
    <div ref={outerRef} className={className}>
      <motion.p
        data-scroll-reveal="true"
        initial={false}
        animate={{ opacity: isVisible ? 1 : 0, y: isVisible ? 0 : hiddenY * 0.7 }}
        transition={{ duration: dur, delay: 0, ease: ATELIER_EASE }}
        className="text-xs font-medium tracking-wide text-[#C43C32] mb-2"
      >
        {kicker}
      </motion.p>
      <motion.h2
        data-scroll-reveal="true"
        initial={false}
        animate={{ opacity: isVisible ? 1 : 0, y: isVisible ? 0 : hiddenY }}
        transition={{ duration: dur, delay: isVisible ? 0.09 : 0.02, ease: ATELIER_EASE }}
        className={`font-serif text-3xl md:text-4xl font-semibold tracking-tight text-[#1A1916] ${titleClassName}`}
      >
        {title}
      </motion.h2>
      {description && (
        <motion.p
          data-scroll-reveal="true"
          initial={false}
          animate={{ opacity: isVisible ? 1 : 0, y: isVisible ? 0 : hiddenY * 1.15 }}
          transition={{ duration: dur, delay: isVisible ? 0.18 : 0.04, ease: ATELIER_EASE }}
          className={`text-sm text-[#635E54] mt-1.5 ${descriptionClassName}`}
        >
          {description}
        </motion.p>
      )}
    </div>
  );
}

const gridContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.03,
    },
  },
};

const cardItemVariants: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: 'spring',
      stiffness: 280,
      damping: 26,
      mass: 0.85,
    },
  },
};

interface RecapCardGridProps {
  children: ReactNode;
  className?: string;
}

export function RecapCardGrid({ children, className = '' }: RecapCardGridProps) {
  return (
    <motion.div
      variants={gridContainerVariants}
      initial="hidden"
      animate="visible"
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface MotionRecapCardProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  isHighlighted?: boolean;
}

/**
 * Spring-driven data recap card with calm staggered entry, hover lift,
 * and subtle calendar-link highlight emphasis.
 */
export function MotionRecapCard({
  children,
  onClick,
  className = '',
  isHighlighted = false,
}: MotionRecapCardProps) {
  return (
    <motion.article
      variants={cardItemVariants}
      animate={
        isHighlighted
          ? {
              y: -5,
              scale: 1.022,
              transition: ATELIER_SPRING,
            }
          : {
              y: 0,
              scale: 1,
              transition: ATELIER_SPRING,
            }
      }
      whileHover={{
        y: -4,
        scale: 1.014,
        transition: ATELIER_SPRING,
      }}
      whileTap={{
        scale: 0.992,
        transition: { duration: 0.1 },
      }}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.article>
  );
}

const ORGANIC_BREATHE_EASE: [number, number, number, number] = [0.37, 0, 0.63, 1];

interface OrganicPulseBarProps {
  className?: string;
  delay?: number;
  duration?: number;
}

/**
 * Soft, botanical breathing skeleton placeholder using compositor-only
 * opacity and subtle scale transforms.
 */
export function OrganicPulseBar({
  className = '',
  delay = 0,
  duration = 2.4,
}: OrganicPulseBarProps) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0.5, scale: 0.992 }}
      animate={{
        opacity: [0.46, 0.92, 0.46],
        scale: [0.992, 1.004, 0.992],
      }}
      transition={{
        duration,
        repeat: Infinity,
        ease: ORGANIC_BREATHE_EASE,
        delay,
      }}
      className={`bg-[#E9E3D7] ${className}`}
    />
  );
}

interface RecapCardSkeletonProps {
  index?: number;
}

/**
 * Organic pulsing skeleton matching MotionRecapCard dimensions (delta <= 2px).
 */
export function RecapCardSkeleton({ index = 0 }: RecapCardSkeletonProps) {
  const baseDelay = (index % 6) * 0.16;

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: (index % 6) * 0.04, ease: ATELIER_EASE }}
      className="bg-white border border-[#1A1916]/10 rounded-xl overflow-hidden flex flex-col justify-between"
    >
      <div>
        {/* 160px botanical media placeholder with soft drifting organic mist */}
        <div className="relative h-40 w-full overflow-hidden bg-[#EFECE4]">
          <motion.div
            animate={{
              x: ['-14%', '14%', '-14%'],
              opacity: [0.35, 0.82, 0.35],
            }}
            transition={{
              duration: 3.4,
              repeat: Infinity,
              ease: ORGANIC_BREATHE_EASE,
              delay: baseDelay,
            }}
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_45%_42%,rgba(250,248,244,0.85),transparent_68%)]"
          />
          <motion.div
            animate={{
              scale: [0.94, 1.05, 0.94],
              opacity: [0.28, 0.62, 0.28],
            }}
            transition={{
              duration: 2.8,
              repeat: Infinity,
              ease: ORGANIC_BREATHE_EASE,
              delay: baseDelay + 0.2,
            }}
            className="absolute inset-0 flex items-center justify-center"
          >
            <div className="w-16 h-16 rounded-full border border-[#D8D0C1]/80 bg-[#F7F5F0]/45" />
          </motion.div>
        </div>

        <div className="p-5">
          {/* Table code & zone/shift row */}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <OrganicPulseBar className="h-4 w-16 rounded-md" delay={baseDelay} />
            <OrganicPulseBar className="h-4 w-32 rounded-md" delay={baseDelay + 0.1} />
          </div>

          {/* Serif title placeholder */}
          <OrganicPulseBar className="h-6 w-4/5 rounded-md mt-1" delay={baseDelay + 0.14} />

          {/* Floral recipe line placeholder */}
          <OrganicPulseBar className="h-3.5 w-3/4 rounded-md mt-2" delay={baseDelay + 0.2} />

          {/* 3-Column Lead / Stems / Pieces Grid */}
          <div className="mt-4 pt-3 border-t border-[#1A1916]/8 grid grid-cols-3 gap-2">
            <div>
              <OrganicPulseBar className="h-3 w-9 rounded-sm" delay={baseDelay + 0.22} />
              <OrganicPulseBar className="h-4 w-16 rounded-md mt-1.5" delay={baseDelay + 0.28} />
            </div>
            <div>
              <OrganicPulseBar className="h-3 w-10 rounded-sm" delay={baseDelay + 0.26} />
              <OrganicPulseBar className="h-4 w-10 rounded-md mt-1.5" delay={baseDelay + 0.32} />
            </div>
            <div>
              <OrganicPulseBar className="h-3 w-11 rounded-sm" delay={baseDelay + 0.3} />
              <OrganicPulseBar className="h-4 w-11 rounded-md mt-1.5" delay={baseDelay + 0.36} />
            </div>
          </div>
        </div>
      </div>

      {/* Footer status & action strip */}
      <div className="px-5 py-3.5 bg-[#FAF8F4] border-t border-[#1A1916]/8 flex items-center justify-between gap-3">
        <OrganicPulseBar className="h-4 w-20 rounded-md" delay={baseDelay + 0.24} />
        <OrganicPulseBar className="h-7 w-24 rounded-lg bg-[#E4DED2]" delay={baseDelay + 0.34} />
      </div>
    </motion.div>
  );
}

/**
 * Translucent organic pulsing veil rendered on an individual card while
 * its record is synchronizing in the background.
 */
export function RecapCardSyncOverlay() {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: ATELIER_EASE }}
      className="absolute inset-0 z-20 bg-[#FAF8F4]/78 backdrop-blur-[1px] flex flex-col justify-between pointer-events-none"
    >
      <div>
        <div className="relative h-40 w-full overflow-hidden bg-[#EFECE4]/75">
          <motion.div
            animate={{
              x: ['-16%', '16%', '-16%'],
              opacity: [0.35, 0.85, 0.35],
            }}
            transition={{
              duration: 2.2,
              repeat: Infinity,
              ease: ORGANIC_BREATHE_EASE,
            }}
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(255,255,255,0.85),transparent_70%)]"
          />
        </div>
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <OrganicPulseBar className="h-4 w-16 rounded-md" duration={1.8} />
            <OrganicPulseBar className="h-4 w-28 rounded-md" delay={0.12} duration={1.8} />
          </div>
          <OrganicPulseBar className="h-6 w-3/4 rounded-md mt-1" delay={0.18} duration={1.8} />
          <OrganicPulseBar className="h-3.5 w-2/3 rounded-md mt-2" delay={0.24} duration={1.8} />
          <div className="mt-4 pt-3 border-t border-[#1A1916]/8 grid grid-cols-3 gap-2">
            <OrganicPulseBar className="h-8 w-full rounded-md" delay={0.26} duration={1.8} />
            <OrganicPulseBar className="h-8 w-full rounded-md" delay={0.32} duration={1.8} />
            <OrganicPulseBar className="h-8 w-full rounded-md" delay={0.38} duration={1.8} />
          </div>
        </div>
      </div>
      <div className="px-5 py-3.5 bg-[#FAF8F4]/95 border-t border-[#1A1916]/8 flex items-center justify-between gap-3">
        <OrganicPulseBar className="h-4 w-20 rounded-md" delay={0.1} duration={1.8} />
        <OrganicPulseBar className="h-7 w-24 rounded-lg bg-[#E4DED2]" delay={0.22} duration={1.8} />
      </div>
    </motion.div>
  );
}

/**
 * Organic pulsing skeleton table matching the RecapWorkspace ledger view.
 */
export function RecapLedgerSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading table recaps"
      className="bg-white border border-[#1A1916]/10 rounded-xl overflow-x-auto"
    >
      <table className="w-full text-left border-collapse min-w-[780px]">
        <thead>
          <tr className="border-b border-[#1A1916]/10 text-[11px] font-medium text-[#635E54]">
            <th className="py-3.5 px-4">Code</th>
            <th className="py-3.5 px-4">Table Setup &amp; Zone</th>
            <th className="py-3.5 px-4">Lead Worker</th>
            <th className="py-3.5 px-4 text-right">Stems</th>
            <th className="py-3.5 px-4 text-right">Linens / Chargers</th>
            <th className="py-3.5 px-4 text-right">Hours</th>
            <th className="py-3.5 px-4">Status</th>
            <th className="py-3.5 px-4 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#1A1916]/8 text-sm">
          {Array.from({ length: rows }).map((_, idx) => {
            const delay = idx * 0.12;
            return (
              <tr key={idx}>
                <td className="py-3.5 px-4">
                  <OrganicPulseBar className="h-4 w-12 rounded-md" delay={delay} />
                </td>
                <td className="py-3.5 px-4">
                  <OrganicPulseBar className="h-4 w-48 rounded-md" delay={delay + 0.05} />
                  <OrganicPulseBar className="h-3 w-64 rounded-md mt-1.5" delay={delay + 0.1} />
                </td>
                <td className="py-3.5 px-4">
                  <OrganicPulseBar className="h-4 w-24 rounded-md" delay={delay + 0.12} />
                </td>
                <td className="py-3.5 px-4 text-right">
                  <OrganicPulseBar className="h-4 w-10 rounded-md ml-auto" delay={delay + 0.14} />
                </td>
                <td className="py-3.5 px-4 text-right">
                  <OrganicPulseBar className="h-4 w-14 rounded-md ml-auto" delay={delay + 0.16} />
                </td>
                <td className="py-3.5 px-4 text-right">
                  <OrganicPulseBar className="h-4 w-10 rounded-md ml-auto" delay={delay + 0.18} />
                </td>
                <td className="py-3.5 px-4">
                  <OrganicPulseBar className="h-4 w-18 rounded-md" delay={delay + 0.2} />
                </td>
                <td className="py-3.5 px-4 text-right">
                  <OrganicPulseBar className="h-7 w-16 rounded-lg ml-auto" delay={delay + 0.22} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
