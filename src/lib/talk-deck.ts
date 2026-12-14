import { getCollection, type CollectionEntry } from 'astro:content';

interface DeckSlide {
  slide: CollectionEntry<'talks'>;
  /** Empty for the cover. */
  part: string;
}

/** The loader guarantees slide 2 opens a part. */
export const talkDecks = async (): Promise<Map<string, DeckSlide[]>> => {
  const slides = await getCollection('talks');
  const decks = Map.groupBy(slides, (slide) => slide.data.deck);
  return new Map(
    [...decks].map(([deck, entries]) => {
      const ordered = entries.toSorted((a, b) => a.data.number - b.data.number);
      const withParts = ordered.reduce<DeckSlide[]>(
        (found, slide) => [
          ...found,
          { slide, part: slide.data.part ?? found.at(-1)?.part ?? '' },
        ],
        [],
      );
      return [deck, withParts];
    }),
  );
};

/** The cover's first paragraph under its title: the deck's own subtitle, if it has one. */
export const coverSubtitle = (
  cover: CollectionEntry<'talks'>,
): string | undefined => {
  const paragraph = /<p>([\s\S]*?)<\/p>/.exec(cover.rendered?.html ?? '')?.[1];
  const text = paragraph?.replace(/<[^>]+>/g, '').trim();
  return text || undefined;
};

export interface TalkEvent {
  readonly name: string;
  readonly date: Date;
}

/* Kept out of the deck's frontmatter: the talk PDF stores a hash of the deck. */
const TALK_EVENTS: Readonly<Record<string, TalkEvent>> = {
  'open-source-is-not-just-code': {
    name: 'WeAreDevelopers World Congress',
    date: new Date('2026-07-10T00:00:00Z'),
  },
};

export const talkEvent = (deck: string): TalkEvent | undefined =>
  TALK_EVENTS[deck];
