import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Cloud, CloudRain, LocateFixed, Moon, RefreshCw, Sun, ThermometerSnowflake } from 'lucide-react';
import { StudioWeatherData, TimeOfDayPeriod, TimeOfDayPreference } from '../types';
import { ATELIER_EASE } from './MotionPrimitives';

type SkyOverride = 'live' | 'clear' | 'cloudy' | 'rain';

export function resolveLocalTimePeriod(date: Date = new Date()): TimeOfDayPeriod {
  const hourFloat = date.getHours() + date.getMinutes() / 60;
  if (hourFloat >= 5.5 && hourFloat < 11.25) return 'morning';
  if (hourFloat >= 11.25 && hourFloat < 16.75) return 'afternoon';
  if (hourFloat >= 16.75 && hourFloat < 19.25) return 'dusk';
  return 'night';
}

interface StudioWeatherIndicatorProps {
  onWeatherChange?: (weather: StudioWeatherData | null) => void;
  onTimePeriodChange?: (period: TimeOfDayPeriod) => void;
}

const STUDIO_LOCATIONS = [
  { label: 'Florence Atelier', lat: 43.7696, lon: 11.2558 },
  { label: 'Singapore Conservatory', lat: 1.3521, lon: 103.8198 },
  { label: 'London Studio', lat: 51.5074, lon: -0.1278 },
  { label: 'Tokyo Pavilion', lat: 35.6762, lon: 139.6503 },
  { label: 'San Francisco Studio', lat: 37.7749, lon: -122.4194 },
] as const;

function WeatherIcon({ code, isNight }: { code: number; isNight: boolean }) {
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 99)) {
    return <CloudRain className="w-3.5 h-3.5 text-[#524E46]" />;
  }
  if (code >= 1 && code <= 48) {
    return <Cloud className="w-3.5 h-3.5 text-[#524E46]" />;
  }
  if (isNight) {
    return <Moon className="w-3.5 h-3.5 text-[#3B5284]" />;
  }
  return <Sun className="w-3.5 h-3.5 text-[#C43C32]" />;
}

export function StudioWeatherIndicator({
  onWeatherChange,
  onTimePeriodChange,
}: StudioWeatherIndicatorProps) {
  const [open, setOpen] = useState(false);
  const [weather, setWeather] = useState<StudioWeatherData | null>(null);
  const [skyOverride, setSkyOverride] = useState<SkyOverride>('live');
  const [timePreference, setTimePreference] = useState<TimeOfDayPreference>('auto');
  const [localTimePeriod, setLocalTimePeriod] = useState<TimeOfDayPeriod>(() =>
    resolveLocalTimePeriod()
  );
  const [loading, setLoading] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState(0);
  const [coords, setCoords] = useState<{ lat: number; lon: number; label: string }>({
    lat: STUDIO_LOCATIONS[0].lat,
    lon: STUDIO_LOCATIONS[0].lon,
    label: STUDIO_LOCATIONS[0].label,
  });
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncClock = () => setLocalTimePeriod(resolveLocalTimePeriod());
    syncClock();
    const timer = window.setInterval(syncClock, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const resolvedTimePeriod: TimeOfDayPeriod =
    timePreference === 'auto' ? localTimePeriod : timePreference;

  useEffect(() => {
    onTimePeriodChange?.(resolvedTimePeriod);
  }, [resolvedTimePeriod, onTimePeriodChange]);

  const loadWeather = useCallback(async (target: { lat: number; lon: number; label: string }) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        lat: String(target.lat),
        lon: String(target.lon),
        label: target.label,
      });
      const res = await fetch(`/api/weather?${params.toString()}`);
      if (!res.ok) return;
      const data: StudioWeatherData = await res.json();
      setWeather(data);
    } catch {
      // Fail quietly so header stays calm
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather(coords);
  }, [coords, loadWeather]);

  useEffect(() => {
    if (!onWeatherChange) return;
    if (skyOverride === 'live') {
      onWeatherChange(weather);
      return;
    }
    const base: StudioWeatherData = weather ?? {
      locationLabel: coords.label,
      tempC: 14,
      humidity: 68,
      windKmh: 12,
      condition: 'Clear',
      weatherCode: 0,
      idealStorageC: '2–4°C',
      idealHumidity: '85–90% RH',
      guidance: 'Live meadow atmosphere preview.',
    };
    if (skyOverride === 'clear') {
      onWeatherChange({ ...base, weatherCode: 0, condition: 'Clear', windKmh: 6 });
    } else if (skyOverride === 'cloudy') {
      onWeatherChange({ ...base, weatherCode: 2, condition: 'Partly Cloudy', windKmh: 14 });
    } else {
      onWeatherChange({ ...base, weatherCode: 63, condition: 'Rain', windKmh: 22 });
    }
  }, [weather, skyOverride, coords.label, onWeatherChange]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleUseBrowserLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: 'Local Studio',
        });
      },
      () => {
        setLoading(false);
      },
      { timeout: 6000 }
    );
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Studio weather and floral storage temperature guide"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[#524E46] hover:text-[#1A1916] hover:bg-[#EFECE4]/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {weather ? (
          <>
            <WeatherIcon
              isNight={resolvedTimePeriod === 'night'}
              code={
                skyOverride === 'clear'
                  ? 0
                  : skyOverride === 'cloudy'
                    ? 2
                    : skyOverride === 'rain'
                      ? 63
                      : weather.weatherCode
              }
            />
            <span className="font-mono tabular-nums font-medium text-[#1A1916]">
              {Math.round(weather.tempC)}°C
            </span>
            <span className="hidden sm:inline text-[#8E887E]">·</span>
            <span className="hidden sm:inline text-[11px] text-[#635E54] font-mono tabular-nums">
              Store {weather.idealStorageC}
            </span>
          </>
        ) : (
          <>
            <ThermometerSnowflake className="w-3.5 h-3.5 text-[#635E54]" />
            <span className="text-[11px] text-[#635E54]">Cooler</span>
          </>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.18, ease: ATELIER_EASE }}
            className="absolute right-0 mt-2 w-80 bg-[#FAF8F4] border border-[#1A1916]/12 rounded-xl shadow-lg p-4 z-50 text-left"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#1A1916]/10">
              <div>
                <p className="text-[11px] font-medium text-[#C43C32]">
                  {weather?.locationLabel || coords.label}
                </p>
                <p className="font-serif text-lg font-semibold text-[#1A1916] leading-tight mt-0.5">
                  Floral Cold-Room Guidance
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadWeather(coords)}
                aria-label="Refresh weather"
                className="p-1.5 rounded-md text-[#635E54] hover:text-[#1A1916] hover:bg-[#EFECE4] transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {weather ? (
              <div className="py-3 space-y-3">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-white border border-[#1A1916]/8">
                    <p className="text-[10px] text-[#635E54]">Ambient</p>
                    <p className="font-mono font-semibold tabular-nums text-[#1A1916] mt-0.5">
                      {weather.tempC}°C
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#1A1916]/8">
                    <p className="text-[10px] text-[#635E54]">Humidity</p>
                    <p className="font-mono font-semibold tabular-nums text-[#1A1916] mt-0.5">
                      {weather.humidity}%
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#1A1916]/8">
                    <p className="text-[10px] text-[#635E54]">Sky</p>
                    <p className="font-medium text-[#1A1916] truncate mt-0.5">
                      {weather.condition}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-white border border-[#1A1916]/10">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[#1A1916]">Recommended Cooler</span>
                    <span className="font-mono font-semibold tabular-nums text-[#C43C32]">
                      {weather.idealStorageC} · {weather.idealHumidity}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#524E46] leading-relaxed">{weather.guidance}</p>
                </div>
              </div>
            ) : (
              <p className="py-4 text-xs text-[#635E54]">Loading local conditions...</p>
            )}

            <div className="pt-2.5 border-t border-[#1A1916]/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label="Select studio location"
                  value={selectedPreset}
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    setSelectedPreset(idx);
                    const loc = STUDIO_LOCATIONS[idx];
                    if (loc) setCoords({ ...loc });
                  }}
                  className="flex-1 px-2 py-1 rounded-md bg-white border border-[#1A1916]/12 text-[11px] text-[#1A1916] focus:outline-none focus:border-[#C43C32]"
                >
                  {STUDIO_LOCATIONS.map((loc, idx) => (
                    <option key={loc.label} value={idx}>
                      {loc.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleUseBrowserLocation}
                  title="Use my current location"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#1A1916]/12 hover:bg-[#EFECE4] text-[11px] font-medium text-[#1A1916] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LocateFixed className="w-3 h-3 text-[#C43C32]" />
                  <span>Locate</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-1.5 pt-1">
                <span className="text-[10px] text-[#635E54]">Meadow Sky</span>
                <div className="inline-flex items-center rounded-md bg-white border border-[#1A1916]/10 p-0.5">
                  {(['live', 'clear', 'cloudy', 'rain'] as SkyOverride[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSkyOverride(mode)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium capitalize transition-colors cursor-pointer ${
                        skyOverride === mode
                          ? 'bg-[#1A1916] text-[#FAF8F4]'
                          : 'text-[#635E54] hover:text-[#1A1916]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] text-[#635E54]">
                  Time{timePreference === 'auto' ? ` · ${localTimePeriod}` : ''}
                </span>
                <div className="inline-flex items-center rounded-md bg-white border border-[#1A1916]/10 p-0.5">
                  {(
                    [
                      { key: 'auto', label: 'Auto' },
                      { key: 'morning', label: 'AM' },
                      { key: 'afternoon', label: 'Day' },
                      { key: 'dusk', label: 'Dusk' },
                      { key: 'night', label: 'Night' },
                    ] as { key: TimeOfDayPreference; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setTimePreference(opt.key)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                        timePreference === opt.key
                          ? 'bg-[#1A1916] text-[#FAF8F4]'
                          : 'text-[#635E54] hover:text-[#1A1916]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
