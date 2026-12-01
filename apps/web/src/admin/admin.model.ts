/**
 * What a door is, as the admin picks it first: a plain message, one of the activities, or a
 * friend door. The studio turns it into the door's activity and maker.
 */
export const DOOR_KINDS = [
  'message',
  'poll',
  'herd',
  'quiz',
  'guess',
  'sound',
  'meetup',
  'photo',
  'team',
  'pair',
  'santa',
  'telephone',
  'friend',
] as const;
export type DoorKind = (typeof DOOR_KINDS)[number];

export interface DoorKindInfo {
  readonly label: string;
  /** One line under the label in the picker. */
  readonly hint: string;
  /** The tile's colour. */
  readonly color: string;
}

export const DOOR_KIND_INFO: Readonly<Record<DoorKind, DoorKindInfo>> = {
  message: { label: 'Melding', hint: 'Ord, bilde, sang eller video', color: '#8a6be8' },
  poll: { label: 'Avstemning', hint: 'Alle stemmer, resultatet kommer i kveld', color: '#e8546b' },
  herd: {
    label: 'Følg flokken',
    hint: 'Hot or not: poeng hvis du velger som de fleste',
    color: '#4f8de8',
  },
  quiz: { label: 'Quiz', hint: 'Ett svar er riktig', color: '#e8a33a' },
  guess: { label: 'Gjett', hint: 'Skriv svaret: emoji-gåte, uskarpt bilde', color: '#4fbf7f' },
  sound: {
    label: 'Gjett lyden',
    hint: 'Et lydklipp som spilles litt lenger utover dagen',
    color: '#2f9c8f',
  },
  meetup: {
    label: 'Avtale',
    hint: 'Stem over et tidspunkt, alle får beskjed når det er tid',
    color: '#e07b39',
  },
  photo: { label: 'BeReal', hint: 'Alle tar bilde, vises samtidig', color: '#d9488f' },
  team: {
    label: 'Lag mot lag',
    hint: 'Den ene gruppa svarer, den andre gjetter',
    color: '#3aa6b8',
  },
  pair: { label: 'To og to', hint: 'Alle skriver til én person', color: '#c97a3a' },
  santa: { label: 'Hemmelig nisse', hint: 'En hemmelig hilsen til én person', color: '#c43a3a' },
  telephone: {
    label: 'Bildetelefon',
    hint: 'Tegn, gjett, tegn over flere luker',
    color: '#6b7de8',
  },
  friend: { label: 'Venneluke', hint: 'En venn lager luken', color: '#5fa85f' },
};

/** A ready idea for a door: the studio starts from one, and the dice swap it for another. */
export interface DoorExample {
  readonly title: string;
  readonly message: string;
  readonly prompt?: string;
  readonly options?: readonly string[];
  /** Quiz: the right option. */
  readonly correct?: string;
  /** Guess: the right answer. */
  readonly answer?: string;
  readonly optionsFromMembers?: boolean;
  /** Meetup: what everyone does together. */
  readonly what?: string;
  /** Photo telephone: the secret words. */
  readonly words?: readonly string[];
}

export const DOOR_EXAMPLES: Readonly<Record<DoorKind, readonly DoorExample[]>> = {
  message: [
    { title: 'God morgen!', message: 'Håper dagen blir fin. Her er noe å smile av.' },
    { title: 'Dagens sang', message: 'Skru opp lyden og syng med.' },
    { title: 'Et minne', message: 'Husker dere denne?' },
  ],
  poll: [
    {
      title: 'Beste julefilm',
      message: 'Stem i vei, resultatet kommer i kveld.',
      prompt: 'Hvilken julefilm er best?',
      options: ['Alene hjemme', 'Grinchen', 'Love Actually', 'Tre nøtter til Askepott'],
    },
    {
      title: 'Hvem er mest …',
      message: '',
      prompt: 'Hvem kommer mest sannsynlig for sent til julebordet?',
      options: [],
      optionsFromMembers: true,
    },
    {
      title: 'Julemiddag',
      message: '',
      prompt: 'Hva skal på bordet?',
      options: ['Ribbe', 'Pinnekjøtt', 'Kalkun', 'Lutefisk'],
    },
  ],
  herd: [
    {
      title: 'Hot or not',
      message: 'Velg det du tror de fleste velger.',
      prompt: 'Ananas på pizza?',
      options: ['Hot', 'Not'],
    },
    {
      title: 'Would you rather',
      message: 'Følg flokken for å få poeng.',
      prompt: 'Heller jul på hytta eller jul i Syden?',
      options: ['Hytta', 'Syden'],
    },
    {
      title: 'Ekte eller plast?',
      message: '',
      prompt: 'Juletre: ekte eller plast?',
      options: ['Ekte', 'Plast'],
    },
  ],
  quiz: [
    {
      title: 'Julequiz',
      message: 'Ett svar er riktig.',
      prompt: 'Hvor mange reinsdyr har julenissen (med Rudolf)?',
      options: ['8', '9', '12'],
      correct: '9',
    },
    {
      title: 'Hvem sa det?',
      message: 'Gjett hvem som sa dette i fjor.',
      prompt: '«Jeg har aldri sett Alene hjemme»',
      options: [],
      optionsFromMembers: true,
    },
    {
      title: 'To sannheter og en løgn',
      message: 'Finn løgnen.',
      prompt: 'Hvilken er løgnen?',
      options: ['Jeg har vært i Japan', 'Jeg har møtt kongen', 'Jeg kan sjonglere'],
    },
  ],
  guess: [
    { title: 'Emoji-gåte', message: '', prompt: '👦🏠🎄🪤', answer: 'Alene hjemme' },
    {
      title: 'Hva er dette?',
      message: 'Bildet blir skarpere utover dagen.',
      prompt: 'Hva er på bildet?',
      answer: 'Juletre',
    },
  ],
  sound: [
    {
      title: 'Gjett lyden',
      message: 'Hør godt etter. Klippet blir lengre utover dagen.',
      prompt: 'Hva er dette?',
      answer: 'Nissen',
    },
    {
      title: 'Gjett sangen',
      message: 'Bare noen sekunder først …',
      prompt: 'Hvilken sang er dette?',
      answer: 'Last Christmas',
    },
    { title: 'Hvem sin stemme?', message: '', prompt: 'Hvem er det som snakker?', answer: 'Ida' },
  ],
  meetup: [
    {
      title: 'FaceTime i kveld?',
      message: 'Stem på et tidspunkt. Alle får beskjed når det er tid.',
      prompt: 'Når passer det å ringes?',
      what: 'FaceTime med alle',
      options: ['19:00', '20:30', '21:30'],
    },
    {
      title: 'Felles film',
      message: 'Vi ser samme julefilm samtidig, hver hjemme hos oss.',
      prompt: 'Når starter vi filmen?',
      what: 'Filmen starter',
      options: ['19:30', '20:00', '21:00'],
    },
  ],
  photo: [
    {
      title: 'BeReal',
      message: 'Ta et bilde nå, akkurat som det er.',
      prompt: 'Vis hva du gjør akkurat nå',
    },
    { title: 'Utsikten', message: '', prompt: 'Ta bilde av det du ser ut vinduet' },
    { title: 'Juleånd', message: '', prompt: 'Vis det mest julete rundt deg' },
  ],
  team: [
    {
      title: 'Jenter mot gutter',
      message: 'Den ene gruppa svarer, den andre gjetter hva de svarte.',
      prompt: 'Hva er viktigst på julaften?',
      options: ['Maten', 'Gavene', 'Familien', 'Sofaen'],
    },
  ],
  pair: [
    { title: 'Noe fint', message: 'Du har fått én person.', prompt: 'Skriv noe fint til' },
    { title: 'Et minne', message: '', prompt: 'Skriv ditt beste minne med' },
  ],
  santa: [
    {
      title: 'Hemmelig nisse',
      message: 'Send en hilsen. Ingen vet at det er deg før i kveld.',
      prompt: 'Du er hemmelig nisse for',
    },
  ],
  telephone: [
    {
      title: 'Bildetelefon',
      message: 'Ta bilde av ordet ditt. Neste luke gjetter noen hva det var.',
      prompt: 'Bildetelefon',
      words: ['Snømann', 'Pepperkake', 'Juletre', 'Nisselue', 'Julekule', 'Grøt'],
    },
  ],
  friend: [{ title: 'Fra en venn', message: 'Denne luken lages av en av dere.' }],
};
