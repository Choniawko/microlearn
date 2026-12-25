import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { z } from 'zod';
import { LearningEvent, Settings, SourceDocument, UserCard } from '@/domain/schemas';
import { FeedSnapshotSchema, type FeedSnapshot, type LearningRepository, type Snapshot } from './repository';

interface Schema extends DBSchema {
  events: { key: string; value: LearningEvent };
  kv: { key: string; value: unknown };
  userCards: { key: string; value: UserCard };
  documents: { key: string; value: SourceDocument };
}

export class IdbRepository implements LearningRepository {
  private constructor(private readonly db: IDBPDatabase<Schema>) {}

  static async open(name = 'microlearn'): Promise<IdbRepository> {
    const db = await openDB<Schema>(name, 1, {
      upgrade(d) {
        d.createObjectStore('events', { keyPath: 'id' });
        d.createObjectStore('kv');
        d.createObjectStore('userCards', { keyPath: 'id' });
        d.createObjectStore('documents', { keyPath: 'id' });
      },
      blocking(_c, _b, e) { (e.target as IDBDatabase).close(); },
    });
    return new IdbRepository(db);
  }

  async load(): Promise<Snapshot> {
    const [events, settings, feed, userCards, documents] = await Promise.all([
      this.db.getAll('events'), this.db.get('kv', 'settings'), this.db.get('kv', 'feed'), this.db.getAll('userCards'), this.db.getAll('documents'),
    ]);
    let skipped = 0;
    const valid = <T>(schema: z.ZodType<T>, rows: unknown[]) => rows.flatMap((r) => {
      const p = schema.safeParse(r);
      if (!p.success) skipped += 1;
      return p.success ? [p.data] : [];
    });
    return {
      events: valid(LearningEvent, events), userCards: valid(UserCard, userCards), documents: valid(SourceDocument, documents),
      settings: Settings.safeParse(settings).data, feed: FeedSnapshotSchema.safeParse(feed).data, skipped,
    };
  }
  async appendEvents(events: LearningEvent[]) {
    const tx = this.db.transaction('events', 'readwrite');
    await Promise.all([...events.map((e) => tx.store.put(e)), tx.done]);
  }
  async saveSettings(s: Settings) { await this.db.put('kv', s, 'settings'); }
  async saveFeed(f: FeedSnapshot) { await this.db.put('kv', f, 'feed'); }
  async putUserCards(cards: UserCard[]) {
    const tx = this.db.transaction('userCards', 'readwrite');
    await Promise.all([...cards.map((c) => tx.store.put(c)), tx.done]);
  }
  async putDocument(d: SourceDocument) { await this.db.put('documents', d); }
  async deleteDocument(id: string) { await this.db.delete('documents', id); }
  async clear() {
    const tx = this.db.transaction(['events', 'kv', 'userCards', 'documents'], 'readwrite');
    await Promise.all([...(['events', 'kv', 'userCards', 'documents'] as const).map((n) => tx.objectStore(n).clear()), tx.done]);
  }
}
