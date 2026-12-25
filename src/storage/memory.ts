import type { LearningEvent, Settings, SourceDocument, UserCard } from '@/domain/schemas';
import type { FeedSnapshot, LearningRepository, Snapshot } from './repository';

/** Zapas na wypadek braku IndexedDB (np. zablokowany magazyn). Dane znikają po zamknięciu aplikacji. */
export class MemoryRepository implements LearningRepository {
  private events = new Map<string, LearningEvent>();
  private cards = new Map<string, UserCard>();
  private docs = new Map<string, SourceDocument>();
  private settings: Settings | undefined;
  private feed: FeedSnapshot | undefined;

  async load(): Promise<Snapshot> {
    return { events: [...this.events.values()], userCards: [...this.cards.values()], documents: [...this.docs.values()], settings: this.settings, feed: this.feed, skipped: 0 };
  }
  async appendEvents(events: LearningEvent[]) { for (const e of events) this.events.set(e.id, e); }
  async saveSettings(s: Settings) { this.settings = s; }
  async saveFeed(f: FeedSnapshot) { this.feed = f; }
  async putUserCards(cards: UserCard[]) { for (const c of cards) this.cards.set(c.id, c); }
  async putDocument(d: SourceDocument) { this.docs.set(d.id, d); }
  async deleteDocument(id: string) { this.docs.delete(id); }
  async clear() { this.events.clear(); this.cards.clear(); this.docs.clear(); this.settings = undefined; this.feed = undefined; }
}
