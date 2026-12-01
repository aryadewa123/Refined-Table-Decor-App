import { LogIn, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { StudioWeatherData, TimeOfDayPeriod } from '../types';
import { StudioWeatherIndicator } from './StudioWeatherIndicator';

interface TopBarProps {
  onOpenNewRecap: () => void;
  onWeatherChange?: (weather: StudioWeatherData | null) => void;
  onTimePeriodChange?: (period: TimeOfDayPeriod) => void;
}

export function TopBar({ onOpenNewRecap, onWeatherChange, onTimePeriodChange }: TopBarProps) {
  const { user, authReady, signingIn, signIn, signOut } = useAuth();
  const shortName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Crew';

  return (
    <header className="sticky top-0 z-40 w-full bg-[#F7F5F0]/88 backdrop-blur-md border-b border-[#1A1916]/10">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 xl:px-10 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#overview"
          className="font-serif text-lg sm:text-2xl font-semibold tracking-tight text-[#1A1916] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C43C32]"
        >
          Yabes Atelier
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-4 xl:gap-6 text-[13px] xl:text-sm font-medium text-[#524E46]"
        >
          <a
            href="#studio-3d"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#1A1916] transition-colors relative after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-[#C43C32] after:transition-all after:duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C43C32]"
          >
            3D Studio
          </a>
          <a
            href="#lookbook"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#1A1916] transition-colors relative after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-[#C43C32] after:transition-all after:duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C43C32]"
          >
            Lookbook
          </a>
          <a
            href="#bloom-calendar"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#1A1916] transition-colors relative after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-[#C43C32] after:transition-all after:duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C43C32]"
          >
            Calendar
          </a>
          <a
            href="#shift-recap"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#1A1916] transition-colors relative after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-[#C43C32] after:transition-all after:duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C43C32]"
          >
            Shift Recap
          </a>
          <a
            href="#inventory"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#1A1916] transition-colors relative after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-[#C43C32] after:transition-all after:duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C43C32]"
          >
            Inventory
          </a>
        </nav>

        {/* Zone 3: Subtle Weather Indicator, Crew Sign-In & Primary Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <StudioWeatherIndicator
            onWeatherChange={onWeatherChange}
            onTimePeriodChange={onTimePeriodChange}
          />

          {authReady &&
            (user ? (
              <button
                type="button"
                onClick={signOut}
                title={`Signed in as ${user.email || shortName} · Click to sign out`}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium text-[#1A1916] bg-white border border-[#1A1916]/12 hover:bg-[#EFECE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[64px] sm:max-w-[96px] truncate">{shortName}</span>
                <LogOut className="w-3.5 h-3.5 text-[#635E54]" />
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={signIn}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium text-[#1A1916] bg-white border border-[#1A1916]/12 hover:bg-[#EFECE4] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#C43C32]" />
                <span className="xl:hidden">{signingIn ? '...' : 'Sign In'}</span>
                <span className="hidden xl:inline">{signingIn ? 'Signing in...' : 'Crew Sign In'}</span>
              </button>
            ))}

          <button
            type="button"
            onClick={onOpenNewRecap}
            className="px-2.5 sm:px-3.5 xl:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-[#FAF8F4] bg-[#1A1916] hover:bg-[#C43C32] active:scale-[0.98] rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C43C32]"
          >
            Log Recap
          </button>
        </div>
      </div>
    </header>
  );
}
