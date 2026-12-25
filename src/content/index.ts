import { ContentPack } from '@/domain/schemas';
import { foundations } from './cards/foundations';
import { power } from './cards/power';
import { concepts, domains, paths } from './graph';

export const starterPack = ContentPack.parse({
  id: 'power-engineering', title: 'Elektrotechnika i energetyka', domains, concepts, paths, cards: [...foundations, ...power],
});
export const packs = [starterPack];
