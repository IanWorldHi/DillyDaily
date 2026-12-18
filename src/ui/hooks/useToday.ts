import { useEffect, useState } from 'react';
import type { DayKey } from '../../shared/types';
import { localDayKey, msUntilNextLocalMidnight } from '../../lib/dates';

/**
 * Today's local day key. Rolls over at local midnight while the page stays open, and re-checks
 * when the page regains focus (timers can be late after the computer sleeps).
 */
export function useToday(): DayKey {
  const [today, setToday] = useState<DayKey>(() => localDayKey());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => setToday(localDayKey());
    const arm = () => {
      // A small margin so a timer that fires a hair early still lands in the new day; if it
      // doesn't, arm() simply schedules again.
      timer = setTimeout(() => {
        update();
        arm();
      }, msUntilNextLocalMidnight() + 250);
    };
    arm();
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return today;
}
