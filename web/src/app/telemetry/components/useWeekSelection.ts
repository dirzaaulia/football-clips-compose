import { useMemo, useState } from 'react';
import { WeekCompetitionGroup } from '../types';

/** Selected week for the grouped highlights list; falls back to the newest week when the selection disappears. */
export function useWeekSelection(groups: WeekCompetitionGroup[]) {
  const [selected, setSelected] = useState<string>('');
  const activeKey = useMemo(() => {
    if (selected === 'ALL' || groups.some((g) => g.monthWeekKey === selected)) return selected;
    return groups[0]?.monthWeekKey ?? 'ALL';
  }, [groups, selected]);
  return { activeKey, setSelectedWeekKey: setSelected };
}
