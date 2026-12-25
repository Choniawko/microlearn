import { z } from 'zod';
import { Backup, type LearningEvent, type Settings, type Slot, type SourceDocument, type UserCard } from '@/domain/schemas';
import type { FeedItem } from '@/engine/recommender';

/**
 * Port do magazynu danych. Aplikacja zna tylko ten interfejs, więc IndexedDB można zastąpić
 * klientem API albo adapterem synchronizującym bez zmian w UI i silniku.
 */
export interface LearningRepository {
  load(): Promise<Snapshot>;
  /** Dziennik jest tylko dopisywany. Powtórny zapis tego samego id niczego nie zmienia. */
  appendEvents(events: LearningEvent[]): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  saveFeed(feed: FeedSnapshot): Promise<void>;
  putUserCards(cards: UserCard[]): Promise<void>;
  putDocument(doc: SourceDocument): Promise<void>;
  deleteDocument(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface FeedSnapshot { items: FeedItem[]; index: number; savedAt: number }
export interface Snapshot {
  events: LearningEvent[];
  settings: Settings | undefined;
  feed: FeedSnapshot | undefined;
  userCards: UserCard[];
  documents: SourceDocument[];
  /** Rekordy, których nie dało się odczytać. Zostają w bazie nietknięte. */
  skipped: number;
}

export const FeedSnapshotSchema = z.object({
  items: z.array(z.object({ uid: z.string(), cardId: z.string(), slot: z.enum(['new', 'review', 'exercise', 'apply', 'fact'] satisfies Slot[]), reason: z.string() })),
  index: z.number().int(),
  savedAt: z.number(),
});

export function createBackup(s: Pick<Snapshot, 'events' | 'userCards' | 'documents'> & { settings: Settings }, now = new Date()): Backup {
  return {
    format: 'microlearn-backup', version: 1, exportedAt: now.toISOString(),
    // Klucz API nigdy nie opuszcza urządzenia w pliku kopii.
    settings: { ...s.settings, llm: { ...s.settings.llm, apiKey: '' } },
    events: s.events, userCards: s.userCards, documents: s.documents,
  };
}

export function parseBackup(text: string): Backup {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('To nie jest poprawny plik JSON.'); }
  const res = Backup.safeParse(raw);
  if (!res.success) {
    const first = res.error.issues[0];
    throw new Error(`Plik nie jest kopią MicroLearn lub jest uszkodzony (${first?.path.join('.') || 'format'}).`);
  }
  return res.data;
}

/** Scala dzienniki po id: import jest bezpieczny także wtedy, gdy część danych już tu jest. */
export function mergeById<T extends { id: string }>(current: T[], incoming: T[]): { merged: T[]; added: T[] } {
  const known = new Set(current.map((x) => x.id));
  const added = incoming.filter((x) => !known.has(x.id) && known.add(x.id));
  return { merged: [...current, ...added], added };
}
