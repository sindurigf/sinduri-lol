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
