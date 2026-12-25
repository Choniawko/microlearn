import { packs } from '@/content';
import { buildLibrary } from '@/domain/library';
import { Settings, type LearningEvent, type NewLearningEvent } from '@/domain/schemas';
import type { FeedItem, RecommendationContext } from '@/engine/recommender';
import { emptyProgress } from '@/engine/progress';

export const lib = buildLibrary(packs);
export const T0 = Date.UTC(2027, 0, 4, 10);
let n = 0;
export const ev = (ts: number, e: NewLearningEvent): LearningEvent => ({ ...e, id: `e${String(n++).padStart(6, '0')}`, ts, device: 'test' }) as LearningEvent;
export const settings = (p: Partial<Settings> = {}): Settings => ({ ...Settings.parse({}), ...p });
export const ctx = (p: Partial<RecommendationContext> = {}): RecommendationContext => {
  let seed = 7;
  return { lib, progress: emptyProgress(), settings: settings(), history: [] as FeedItem[], now: T0, random: () => (seed = (seed * 16807) % 2147483647) / 2147483647, ...p };
};
