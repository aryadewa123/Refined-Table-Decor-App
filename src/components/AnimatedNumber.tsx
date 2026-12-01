import { useEffect, useState } from 'react';
import { useSpring } from 'motion/react';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
}

export function AnimatedNumber({ value, decimals = 0, suffix = '' }: AnimatedNumberProps) {
  const spring = useSpring(value, { stiffness: 110, damping: 22, mass: 0.8 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  useEffect(() => {
    const unsub = spring.on('change', (latest) => {
      setDisplay(latest);
    });
    return () => unsub();
  }, [spring]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-US');

  return (
    <span className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}
