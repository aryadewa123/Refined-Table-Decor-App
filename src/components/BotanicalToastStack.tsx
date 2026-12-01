import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { ATELIER_EASE } from './MotionPrimitives';

export interface BotanicalToast {
  id: string;
  title: string;
  subtitle: string;
  kicker?: string;
  durationMs?: number;
}

interface BotanicalToastStackProps {
  toasts: BotanicalToast[];
  onDismiss: (id: string) => void;
}

function BotanicalBlossomMark() {
  return (
    <motion.svg
      viewBox="0 0 28 28"
      fill="none"
      className="w-5 h-5 text-[#2D5A3F]"
      aria-hidden="true"
      initial={{ scale: 0.72, rotate: -10, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ duration: 0.55, ease: ATELIER_EASE }}
    >
      {/* Gentle botanical stem */}
      <motion.path
        d="M14 23.5C14 18.5 14 14.5 14 10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.45, ease: ATELIER_EASE }}
      />
      {/* Left & right leaves */}
      <motion.path
        d="M14 18.5C10.8 18.2 8.5 16.3 8 13.5C10.9 13.5 13.1 15.3 14 18.5Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.12, ease: ATELIER_EASE }}
      />
      <motion.path
        d="M14 16.5C17.2 16.2 19.5 14.3 20 11.5C17.1 11.5 14.9 13.3 14 16.5Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.18, ease: ATELIER_EASE }}
      />
      {/* Unfurling poppy crown petals */}
      <motion.path
        d="M14 4.5C16.2 5.4 17.6 7.5 16.9 9.7C16 10.7 14.9 11.2 14 11.2C13.1 11.2 12 10.7 11.1 9.7C10.4 7.5 11.8 5.4 14 4.5Z"
        fill="#C43C32"
        fillOpacity="0.88"
        initial={{ scale: 0.45, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.48, delay: 0.16, ease: ATELIER_EASE }}
      />
    </motion.svg>
  );
}

export function BotanicalToastStack({ toasts, onDismiss }: BotanicalToastStackProps) {
  return (
    <div
      aria-live="polite"
      aria-label="Shift verification notifications"
      className="fixed top-20 right-4 sm:right-6 z-50 flex flex-col gap-2.5 w-[min(376px,calc(100vw-2rem))] pointer-events-none"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {toasts.map((toast) => {
          const durationSec = (toast.durationMs ?? 4800) / 1000;
          return (
            <motion.div
              key={toast.id}
              layout
              role="status"
              initial={{ opacity: 0, y: -14, scale: 0.94, rotate: -0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
              exit={{
                opacity: 0,
                y: -10,
                scale: 0.95,
                transition: { duration: 0.24, ease: ATELIER_EASE },
              }}
              transition={{
                type: 'spring',
                stiffness: 270,
                damping: 24,
                mass: 0.88,
              }}
              className="pointer-events-auto relative overflow-hidden rounded-xl bg-[#FAF8F4]/96 backdrop-blur-md border border-[#1A1916]/12 shadow-[0_14px_34px_rgba(26,25,22,0.09)]"
            >
              <div className="p-3.5 pr-3 flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#EDF3EE] border border-[#2D5A3F]/15 flex items-center justify-center shrink-0 mt-0.5">
                  <BotanicalBlossomMark />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-[#2D5A3F]">
                    {toast.kicker || 'Shift Verified'}
                  </p>
                  <p className="font-serif text-lg font-semibold text-[#1A1916] leading-snug truncate">
                    {toast.title}
                  </p>
                  <p className="text-xs text-[#635E54] mt-0.5 tabular-nums truncate">
                    {toast.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onDismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="p-1.5 rounded-lg text-[#635E54] hover:text-[#1A1916] hover:bg-[#EFECE4] transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Botanical progress hairline */}
              <div className="h-[2px] w-full bg-[#2D5A3F]/12 overflow-hidden">
                <motion.div
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: durationSec, ease: 'linear' }}
                  style={{ transformOrigin: 'left' }}
                  className="h-full w-full bg-[#2D5A3F]/75"
                />
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
