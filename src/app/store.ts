import { create } from 'zustand';
import { packs, starterPack } from '@/content';
import { newId } from '@/domain/id';
import { buildLibrary, type Library } from '@/domain/library';
import { Settings, type EnergyMode, type LearningEvent, type NewLearningEvent, type SourceDocument, type UserCard } from '@/domain/schemas';
import { applyEvent, emptyProgress, replay, type Progress } from '@/engine/progress';
import { RecommendationEngine, type FeedItem } from '@/engine/recommender';
import { DAY } from '@/engine/srs';
import { IdbRepository } from '@/storage/idb';
import { MemoryRepository } from '@/storage/memory';
import { createBackup, mergeById, parseBackup, type LearningRepository } from '@/storage/repository';

const AHEAD = 5;
const KEEP_HISTORY = 40;
/** Po dłuższej przerwie zaczynamy od świeżej karty; wcześniejsze zostają powyżej. */
const RESUME_WINDOW = 30 * 60_000;
const FOCUS_CARDS = 6;

const engine = new RecommendationEngine();
let repo: LearningRepository = new MemoryRepository();
let loading: Promise<void> | undefined;

const device = (() => {
  try {
    const known = localStorage.getItem('microlearn-device');
    if (known) return known;
    const fresh = newId().slice(0, 8);
    localStorage.setItem('microlearn-device', fresh);
    return fresh;
  } catch { return 'local'; }
})();

/** Ustawienia startowe pierwszego użytkownika. Wszystko można zmienić w aplikacji. */
export const defaultSettings = (): Settings => Settings.parse({
  goals: starterPack.paths.map((p) => p.id),
  baseline: { math: 3, circuits: 2, machines: 2, grid: 2, install: 2, control: 3, storage: 2 },
  interests: { circuits: 1.4, storage: 1.4, control: 1.2 },
});

export interface AnswerView { correct?: boolean; given?: string | undefined; index?: number | undefined; revealed?: boolean | undefined }

interface AppState {
  ready: boolean;
  /** false, gdy przeglądarka nie pozwala trwale zapisywać danych. */
  persistent: boolean;
  notice: string | undefined;
  settings: Settings;
  events: LearningEvent[];
  progress: Progress;
  lib: Library;
  userCards: UserCard[];
  documents: SourceDocument[];
  feed: FeedItem[];
  index: number;
  /** Rośnie, gdy strumień ma przeskoczyć do `index` z kodu, a nie gestem. */
  jump: number;
  focus: { concept: string; left: number } | undefined;
  /** Stan odpowiedzi na kartach bieżącego strumienia, według uid. */
  answers: Record<string, AnswerView>;

  init(): Promise<void>;
  record(e: NewLearningEvent): void;
  remindIn(cardId: string, days: number): void;
  answer(uid: string, view: AnswerView): void;
  setMode(mode: EnergyMode): void;
  updateSettings(patch: Partial<Settings>): void;
  visit(index: number): void;
  focusConcept(id: string): void;
  openCard(id: string): void;
  addDocument(doc: SourceDocument): void;
  removeDocument(id: string): void;
  putUserCards(cards: UserCard[]): void;
  exportData(): string;
  importData(text: string): { events: number; cards: number };
  reset(): Promise<void>;
  notify(text: string | undefined): void;
}

export const useStore = create<AppState>()((set, get) => {
  const guard = (p: Promise<unknown>) => void p.catch((e: unknown) => {
    console.error(e);
    set({ persistent: false });
  });
  const persistFeed = () => {
    const { feed, index } = get();
    guard(repo.saveFeed({ items: feed, index, savedAt: Date.now() }));
  };
  const contextFor = (history: readonly FeedItem[]) => {
    const { lib, progress, settings, focus } = get();
    return { lib, progress, settings, history, now: Date.now(), random: Math.random, focus: focus?.concept };
  };
  /** Zostawia karty do `keep` włącznie i dobiera następne według aktualnego stanu wiedzy. */
  const refill = (keep: number) => {
    let items = get().feed.slice(0, keep + 1);
    const focus = get().focus;
    if (focus) {
      items = [...items, ...engine.extend(contextFor(items), focus.left)];
      set({ focus: undefined });
    }
    const missing = keep + 1 + AHEAD - items.length;
    if (missing > 0) items = [...items, ...engine.extend(contextFor(items), missing)];
    set({ feed: items });
  };
  const rebuild = (userCards: UserCard[]) => {
    const lib = buildLibrary(packs, userCards);
    set({ userCards, lib, progress: replay(get().events, lib) });
  };

  return {
    ready: false, persistent: true, notice: undefined, settings: defaultSettings(), events: [], progress: emptyProgress(), lib: buildLibrary(packs),
    userCards: [], documents: [], feed: [], index: 0, jump: 0, focus: undefined, answers: {},

    init: () => (loading ??= (async () => {
      try {
        repo = await IdbRepository.open();
      } catch (e) {
        console.error(e);
        set({ persistent: false });
      }
      const snap = await repo.load();
      set({ events: snap.events, documents: snap.documents, settings: snap.settings ?? defaultSettings() });
      rebuild(snap.userCards);
      const { lib } = get();
      const saved = (snap.feed?.items ?? []).filter((i) => lib.cards.has(i.cardId));
      const at = snap.feed ? Math.min(snap.feed.index, saved.length - 1) : -1;
      const recent = snap.feed && Date.now() - snap.feed.savedAt < RESUME_WINDOW && at >= 0;
      const from = Math.max(0, at - KEEP_HISTORY);
      if (recent) {
        set({ feed: saved.slice(from), index: at - from });
        refill(at - from);
      } else {
        set({ feed: saved.slice(from, at + 1) });
        refill(at - from);
        set((s) => ({ index: Math.min(at < 0 ? 0 : at - from + 1, Math.max(0, s.feed.length - 1)) }));
      }
      set({ ready: true, ...(snap.skipped ? { notice: `Pominięto nieczytelne rekordy: ${snap.skipped}.` } : {}) });
      persistFeed();
    })()),

    record: (e) => {
      const event = { ...e, id: newId(), ts: Date.now(), device } as LearningEvent;
      set((s) => ({ events: [...s.events, event], progress: applyEvent(s.progress, event, s.lib) }));
      guard(repo.appendEvents([event]));
    },
    remindIn: (cardId, days) => get().record({ type: 'schedule', cardId, dueAt: Date.now() + days * DAY }),
    answer: (uid, view) => {
      set((s) => ({ answers: { ...s.answers, [uid]: { ...s.answers[uid], ...view } } }));
      // Wynik ma od razu wpływać na dobór: pierwsza następna karta zostaje, bo mogła już być widoczna przy przewijaniu.
      if (view.correct !== undefined || view.revealed === undefined) { refill(get().index + 1); persistFeed(); }
    },
    setMode: (mode) => {
      if (mode === get().settings.mode) return;
      get().updateSettings({ mode });
    },
    updateSettings: (patch) => {
      const settings = { ...get().settings, ...patch };
      set({ settings });
      guard(repo.saveSettings(settings));
      if (patch.mode || patch.mix || patch.goals || patch.interests || patch.baseline) { refill(get().index); persistFeed(); }
    },
    visit: (index) => {
      if (index === get().index) return;
      set({ index });
      if (get().feed.length - index <= AHEAD - 2) refill(get().feed.length - 1 >= index + 1 ? index + 1 : index);
      persistFeed();
    },
    focusConcept: (concept) => {
      set({ focus: { concept, left: FOCUS_CARDS } });
      refill(get().index);
      set((s) => ({ index: Math.min(s.index + 1, s.feed.length - 1), jump: s.jump + 1 }));
      persistFeed();
    },
    openCard: (cardId) => {
      const { feed, index } = get();
      const item: FeedItem = { uid: newId(), cardId, slot: 'review', reason: 'Otwarto z listy' };
      set((s) => ({ feed: [...feed.slice(0, index + 1), item], index: index + 1, jump: s.jump + 1 }));
      refill(index + 1);
      persistFeed();
    },
    addDocument: (doc) => { set((s) => ({ documents: [...s.documents, doc] })); guard(repo.putDocument(doc)); },
    removeDocument: (id) => { set((s) => ({ documents: s.documents.filter((d) => d.id !== id) })); guard(repo.deleteDocument(id)); },
    putUserCards: (cards) => {
      const byId = new Map(get().userCards.map((c) => [c.id, c]));
      for (const c of cards) byId.set(c.id, c);
      rebuild([...byId.values()]);
      refill(get().index);
      guard(repo.putUserCards(cards));
    },
    exportData: () => JSON.stringify(createBackup(get()), null, 1),
    importData: (text) => {
      const data = parseBackup(text);
      const s = get();
      const ev = mergeById(s.events, data.events);
      const cards = mergeById(s.userCards, data.userCards);
      const docs = mergeById(s.documents, data.documents);
      const settings = { ...data.settings, llm: s.settings.llm };
      set({ events: ev.merged, documents: docs.merged, settings });
      rebuild(cards.merged);
      refill(get().index);
      guard(Promise.all([repo.appendEvents(ev.added), repo.putUserCards(cards.added), repo.saveSettings(settings), ...docs.added.map((d) => repo.putDocument(d))]));
      persistFeed();
      return { events: ev.added.length, cards: cards.added.length };
    },
    reset: async () => {
      await repo.clear();
      set({ events: [], documents: [], settings: defaultSettings(), feed: [], index: 0, answers: {}, focus: undefined });
      rebuild([]);
      refill(-1);
      set((s) => ({ jump: s.jump + 1 }));
      persistFeed();
    },
    notify: (notice) => set({ notice }),
  };
});
