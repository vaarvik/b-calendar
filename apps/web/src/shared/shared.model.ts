import type { CalendarLocale } from '@b-calendar/contracts';

/** Fixed UI copy for the recipient, per calendar locale. Door content is written by hand. */
export interface RecipientCopy {
  /** For dates and times, e.g. `nb-NO`: the calendar's language, not the browser's. */
  readonly intlLocale: string;
  readonly hello: (name: string) => string;
  /** Shown on a follower's link. */
  readonly following: string;
  readonly nextDoorIn: string;
  readonly allOpen: string;
  /** Before the first door is published. */
  readonly comingSoon: string;
  readonly open: string;
  readonly opensAt: (when: string) => string;
  readonly close: string;
  readonly days: string;
  readonly hours: string;
  readonly minutes: string;
  readonly seconds: string;
  readonly countdownDone: string;
  readonly listen: string;
  readonly pause: string;
  readonly comments: string;
  readonly noComments: string;
  readonly writeComment: string;
  readonly yourName: string;
  readonly send: string;
  readonly commentFailed: string;
  /** The ➕ that opens the emojis. */
  readonly react: string;
  /** How the giver shows among who reacted. */
  readonly giver: string;
  /** Under the comments on the follower link. */
  readonly watchOnly: string;
  readonly scoreboard: string;
  readonly mostLoved: string;
  /** Under a friend door's title while its maker is a secret, and after. */
  readonly fromSomeone: string;
  /** Over a door a friend made. */
  readonly friendDoor: string;
  /** Under the giver's post on a friend door: over to the friend's. */
  readonly seeFriendDoor: (name: string | null) => string;
  /** On the friend's door: back to the giver's post. */
  readonly seeGiverPost: string;
  /** In their own door that opened empty. */
  readonly makeThis: string;
  readonly makeThisWhat: string;
  readonly madeBy: (name: string) => string;
  readonly made: MadeCopy;
  readonly edit: string;
  readonly remove: string;
  readonly copy: string;
  readonly save: string;
  readonly cancel: string;
  readonly edited: string;
  readonly removeConfirm: string;
  readonly searchGifs: string;
  readonly noGifs: string;
  readonly activity: ActivityCopy;
  /** Over a door's sound: a song or any clip. */
  readonly songForYou: string;
  readonly openLink: string;
  readonly notifyTitle: string;
  readonly notifyBody: string;
  readonly notifyButton: string;
  readonly notifyOn: string;
  readonly notifyBlocked: string;
  readonly installTitle: string;
  readonly installSteps: readonly string[];
  readonly badLink: string;
  readonly offline: string;
  readonly door: (number: number) => string;
}

/** The words around the doors a member makes. */
/** What a friend can put behind their door: a plain post, or one of the challenges. */
export const GIFT_KINDS = ['post', 'poll', 'herd', 'quiz', 'guess', 'photo'] as const;
export type GiftKind = (typeof GIFT_KINDS)[number];

export interface MadeCopy {
  /** For dates and times, e.g. `nb-NO`: the calendar's language, not the browser's. */
  readonly intlLocale: string;
  readonly title: string;
  /** Over the banner and the popup. */
  readonly task: string;
  readonly banner: (number: number) => string;
  readonly bannerEmpty: (when: string) => string;
  readonly bannerReady: (number: number) => string;
  readonly bannerReadyWhen: (when: string) => string;
  readonly bannerOpened: (number: number) => string;
  /** Their door opened before they made it: they still can, and the others wait for it. */
  readonly bannerLate: (number: number) => string;
  readonly bannerLateWhat: string;
  readonly popupLeadLate: (number: number) => string;
  readonly savedLate: string;
  /** The last step, for a door that has opened already. */
  readonly stepSaveLate: string;
  /** On the hatch itself, while it is locked. */
  readonly tileEmpty: string;
  readonly tileReady: string;
  readonly start: string;
  readonly change: string;
  readonly later: string;
  readonly close: string;
  readonly popupTitle: string;
  readonly popupLead: (number: number, when: string) => string;
  readonly steps: readonly string[];
  readonly secret: string;
  readonly doorTitle: string;
  readonly titlePlaceholder: string;
  readonly message: string;
  readonly messagePlaceholder: string;
  readonly removePhoto: string;
  /** The challenge: what kind of door, and what to fill in for it. */
  readonly kindTitle: string;
  readonly kinds: Readonly<Record<GiftKind, { readonly label: string; readonly hint: string }>>;
  readonly question: string;
  readonly questionPlaceholder: Readonly<Record<Exclude<GiftKind, 'post'>, string>>;
  readonly options: string;
  readonly option: (number: number) => string;
  readonly addOption: string;
  readonly removeOption: string;
  readonly correct: string;
  readonly pickCorrect: string;
  readonly answer: string;
  readonly answerPlaceholder: string;
  readonly revealNote: string;
  readonly save: string;
  readonly saved: string;
  readonly done: string;
  readonly failed: string;
}

/** The words around a door's activity. */
/** The words of the photo buttons and the camera, in her language. */
export interface CameraCopy {
  readonly camera: string;
  readonly upload: string;
  readonly shoot: string;
  readonly flip: string;
  readonly close: string;
  readonly cameraBlocked: string;
}

export interface ActivityCopy {
  /** For dates and times, e.g. `nb-NO`: the calendar's language, not the browser's. */
  readonly intlLocale: string;
  readonly camera: CameraCopy;
  readonly answered: (count: number, of: number) => string;
  readonly revealsAt: (when: string) => string;
  readonly revealed: string;
  readonly answerFor: (group: string) => string;
  readonly guessFor: (group: string) => string;
  readonly notAsked: string;
  /** On a quiz or guess this member made: they know the answer. */
  readonly madeByYou: string;
  /** Under a receipt while the answer can still be changed. */
  readonly changeUntil: string;
  /** The play button of a sound riddle, with how much of it plays now. */
  readonly playSeconds: (seconds: number) => string;
  readonly playAll: string;
  readonly soundGrows: string;
  /** A meetup: what, before the vote is done. */
  readonly meetupVote: (what: string) => string;
  /** A meetup: decided. */
  readonly meetupDecided: (what: string, when: string) => string;
  readonly meetupNobody: string;
  readonly meetupJoin: string;
  readonly writeHere: string;
  readonly send: string;
  /** On a button while it works. */
  readonly sending: string;
  /** The receipt over what a member sent, by kind. */
  readonly receiptPhoto: string;
  readonly receiptPair: (to: string | null) => string;
  readonly receiptChoice: string;
  readonly receiptGuess: string;
  readonly change: string;
  /** Back to the receipt without changing anything. */
  readonly keep: string;
  readonly toComments: string;
  readonly from: (name: string | null) => string;
  readonly to: (from: string, to: string) => string;
  readonly loneWolves: (names: string) => string;
  readonly points: (names: string) => string;
  readonly nobody: string;
  readonly correct: string;
  readonly majority: string;
  readonly updateApp: string;
  readonly failed: string;
  readonly takePhoto: string;
  readonly retake: string;
  readonly late: string;
  readonly uploading: string;
  readonly yourGuess: string;
  readonly guessed: (guess: string) => string;
  readonly theAnswer: (answer: string) => string;
  readonly searchGifs: string;
  readonly noGifs: string;
  readonly close: string;
  readonly telephoneStep: (step: number) => string;
  readonly secretWord: string;
  readonly whatIsThis: string;
  readonly photographThis: string;
  readonly nothingBefore: string;
  readonly chainsTitle: string;
}

export const RECIPIENT_COPY: Readonly<Record<CalendarLocale, RecipientCopy>> = {
  nb: {
    intlLocale: 'nb-NO',
    hello: (name) => `Hei, ${name}`,
    following: 'Du følger med. Åpner du en luke her, teller det ikke for noen.',
    nextDoorIn: 'Neste luke åpner om',
    allOpen: 'Alle lukene er åpne 💛',
    comingSoon: 'Kommer snart … 🎁',
    open: 'Åpne',
    opensAt: (when) => `Åpner ${when}`,
    close: 'Lukk',
    days: 'd',
    hours: 't',
    minutes: 'm',
    seconds: 's',
    countdownDone: 'Nå! 🎉',
    listen: 'Hør',
    pause: 'Pause',
    songForYou: 'Hør på dette',
    comments: 'Kommentarer',
    noComments: 'Ingen kommentarer ennå. Bli den første!',
    writeComment: 'Skriv en kommentar …',
    yourName: 'Hva heter du?',
    send: 'Send',
    commentFailed: 'Kommentaren ble ikke sendt. Prøv igjen.',
    react: 'Reager',
    giver: 'Giveren 🎁',
    watchOnly: 'Du følger med, så du kan lese, men ikke skrive eller reagere.',
    scoreboard: 'Poengtavle',
    mostLoved: 'Mest elsket',
    fromSomeone: 'Fra en venn',
    friendDoor: 'Venneluke',
    seeFriendDoor: (name) => (name === null ? 'Se vennens luke' : `Se luken ${name} laget`),
    seeGiverPost: 'Se introen igjen',
    makeThis: 'Du skal lage denne luken',
    makeThisWhat: 'De andre ser bare introen til du har laget den.',
    madeBy: (name) => `Laget av ${name}`,
    made: {
      intlLocale: 'nb-NO',
      title: 'Luker du lager',
      task: 'Din oppgave',
      banner: (number) => `Du lager luke ${String(number)}`,
      bannerEmpty: (when) => `Den åpner ${when} og er tom ennå.`,
      bannerReady: (number) => `Luke ${String(number)} er klar`,
      bannerReadyWhen: (when) => `Den åpner ${when}. Du kan endre den helt til da.`,
      bannerOpened: (number) => `Luke ${String(number)} har åpnet. Takk for at du laget den!`,
      bannerLate: (number) => `Luke ${String(number)} har åpnet, men du har ikke laget den ennå`,
      bannerLateWhat: 'De andre venter på den. Lag den nå, så ser alle den med en gang.',
      popupLeadLate: (number) =>
        `Du skal lage luke ${String(number)} til de andre. Den har alt åpnet, så lag den nå: alle ser den med en gang du lagrer.`,
      savedLate: 'Lagret! Nå ser alle luken din.',
      stepSaveLate: 'Trykk Lagre. Da ser alle luken din med en gang.',
      tileEmpty: 'Din luke: trykk og lag den',
      tileReady: 'Din luke: klar',
      start: 'Kom i gang',
      change: 'Endre',
      later: 'Senere',
      close: 'Lukk',
      popupTitle: 'Du har fått en oppgave!',
      popupLead: (number, when) =>
        `Du skal lage luke ${String(number)} til de andre. Den åpner ${when}, og da ser alle det du har laget.`,
      steps: [
        'Velg hva slags luke: et innlegg, eller en utfordring som avstemning, quiz eller gjett.',
        'Gi den en tittel og en beskrivelse.',
        'Legg gjerne til et bilde eller en GIF.',
        'Trykk Lagre. Du kan endre luken helt til den åpner.',
      ],
      secret:
        'Det er hemmelig: ingen ser luken før den åpner, heller ikke giveren. Når den åpner, står det at du laget den.',
      doorTitle: 'Tittel',
      titlePlaceholder: 'F.eks. «Sommeren vi aldri glemmer»',
      message: 'Beskrivelse',
      messagePlaceholder: 'Skriv noe til de andre …',
      removePhoto: 'Fjern bildet',
      kindTitle: 'Hva slags luke?',
      kinds: {
        post: { label: 'Innlegg', hint: 'En hilsen, et minne, et bilde' },
        poll: { label: 'Avstemning', hint: 'Alle stemmer, resultatet kommer i kveld' },
        herd: { label: 'Følg flokken', hint: 'Poeng hvis du velger som de fleste' },
        quiz: { label: 'Quiz', hint: 'Ett svar er riktig' },
        guess: { label: 'Gjett', hint: 'Alle skriver svaret sitt' },
        photo: { label: 'BeReal', hint: 'Alle tar et bilde' },
      },
      question: 'Spørsmålet',
      questionPlaceholder: {
        poll: 'F.eks. Hvilken julefilm er best?',
        herd: 'F.eks. Ananas på pizza?',
        quiz: 'F.eks. Hvor mange reinsdyr har julenissen?',
        guess: 'F.eks. Hvem var verst til å stå på ski i fjor?',
        photo: 'F.eks. Ta bilde av det du spiser akkurat nå',
      },
      options: 'Svaralternativer',
      option: (number) => `Alternativ ${String(number)}`,
      addOption: 'Legg til alternativ',
      removeOption: 'Fjern alternativet',
      correct: 'Riktig',
      pickCorrect: 'Trykk på det riktige svaret.',
      answer: 'Riktig svar',
      answerPlaceholder: 'Det de skal gjette',
      revealNote: 'Svarene vises for alle kl. 20:00 samme dag.',
      save: 'Lagre',
      saved: 'Lagret! Luken er klar, og du kan endre den helt til den åpner.',
      done: 'Ferdig',
      failed: 'Ble ikke lagret. Prøv igjen.',
    },
    edit: 'Rediger',
    remove: 'Slett',
    copy: 'Kopier',
    save: 'Lagre',
    cancel: 'Avbryt',
    edited: 'redigert',
    removeConfirm: 'Slette kommentaren?',
    searchGifs: 'Søk etter GIF …',
    noGifs: 'Ingen GIF-er funnet.',
    activity: {
      intlLocale: 'nb-NO',
      camera: {
        camera: 'Kamera',
        upload: 'Last opp',
        shoot: 'Ta bilde',
        flip: 'Snu kameraet',
        close: 'Lukk',
        cameraBlocked: 'Fikk ikke tilgang til kameraet. Last opp et bilde i stedet.',
      },
      answered: (count, of) => `${String(count)} av ${String(of)} har svart`,
      revealsAt: (when) => `Svarene kommer ${when}`,
      revealed: 'Svarene er ute!',
      answerFor: (group) => `Du svarer for ${group}. Svar ærlig!`,
      guessFor: (group) => `Gjett hva ${group} svarte.`,
      notAsked: 'Denne gangen er det de andre som svarer. Følg med!',
      madeByYou: 'Du laget denne, så du vet svaret. Følg med på hvordan de andre gjetter!',
      changeUntil: 'Du kan endre helt til svarene kommer.',
      playSeconds: (seconds) => `Spill av ${String(seconds)} sek`,
      playAll: 'Spill hele',
      soundGrows: 'Klippet blir lengre utover dagen.',
      meetupVote: (what) => `Stem på når: ${what}`,
      meetupDecided: (what, when) => `${what} kl. ${when}`,
      meetupNobody: 'Ingen stemte, så det blir ingen avtale denne gangen.',
      meetupJoin: 'Bli med',
      writeHere: 'Skriv her …',
      send: 'Send',
      sending: 'Sender …',
      receiptPhoto: 'Bildet ditt er med',
      receiptPair: (to) => (to === null ? 'Sendt' : `Sendt til ${to}`),
      receiptChoice: 'Svaret ditt er lagret',
      receiptGuess: 'Gjetningen din er lagret',
      change: 'Endre',
      keep: 'Avbryt',
      toComments: 'Skriv en kommentar',
      from: (name) => (name === null ? 'Fra noen 🤫' : `Fra ${name}`),
      to: (from, to) => `${from} → ${to}`,
      loneWolves: (names) => `Ensom ulv: ${names}`,
      points: (names) => `Poeng: ${names}`,
      nobody: 'Ingen svarte.',
      correct: 'Riktig',
      majority: 'Flokken',
      updateApp: 'Oppdater appen for å se denne aktiviteten.',
      failed: 'Svaret ble ikke sendt. Prøv igjen.',
      takePhoto: 'Ta bilde nå',
      retake: 'Ta nytt',
      late: 'for sent',
      uploading: 'Laster opp …',
      yourGuess: 'Ditt gjett …',
      guessed: (guess) => `Du gjettet «${guess}». Du kan endre til svarene kommer.`,
      theAnswer: (answer) => `Svaret var: ${answer}`,
      searchGifs: 'Søk etter GIF …',
      noGifs: 'Ingen GIF-er funnet.',
      close: 'Lukk',
      telephoneStep: (step) => `Steg ${String(step)} i bildetelefonen`,
      secretWord: 'Ditt hemmelige ord – ta et bilde av det, uten å vise ordet:',
      whatIsThis: 'Hva er dette? Skriv hva du tror.',
      photographThis: 'Ta et bilde av:',
      nothingBefore: 'Personen før deg rakk det ikke – finn på noe selv!',
      chainsTitle: 'Slik gikk det:',
    },
    openLink: 'Åpne lenken',
    notifyTitle: 'Få beskjed når en luke åpner',
    notifyBody: 'Slå på varsler, så får du et pling hver gang det er noe nytt.',
    notifyButton: 'Slå på varsler',
    notifyOn: 'Varsler er på ✓',
    notifyBlocked: 'Varsler er slått av. Slå dem på i innstillingene for nettleseren.',
    installTitle: 'Legg kalenderen på Hjem-skjermen',
    installSteps: [
      'Trykk på Del-knappen nederst i Safari (firkanten med pil opp).',
      'Velg «Legg til på Hjem-skjerm».',
      'Åpne kalenderen fra Hjem-skjermen og slå på varsler der.',
    ],
    badLink: 'Denne lenken åpner ingen kalender. Bruk lenken du fikk.',
    offline: 'Får ikke kontakt. Prøver igjen …',
    door: (number) => `Luke ${String(number)}`,
  },
  en: {
    intlLocale: 'en-GB',
    hello: (name) => `Hi, ${name}`,
    following: 'You are following along. Opening a door here does not count for anyone.',
    nextDoorIn: 'Next door opens in',
    allOpen: 'Every door is open 💛',
    comingSoon: 'Coming soon … 🎁',
    open: 'Open',
    opensAt: (when) => `Opens ${when}`,
    close: 'Close',
    days: 'd',
    hours: 'h',
    minutes: 'm',
    seconds: 's',
    countdownDone: 'Now! 🎉',
    listen: 'Listen',
    pause: 'Pause',
    songForYou: 'Listen to this',
    comments: 'Comments',
    noComments: 'No comments yet. Be the first!',
    writeComment: 'Write a comment …',
    yourName: 'What is your name?',
    send: 'Send',
    commentFailed: 'The comment was not sent. Try again.',
    react: 'React',
    giver: 'The giver 🎁',
    watchOnly: 'You are following along: you can read, not write or react.',
    scoreboard: 'Scoreboard',
    mostLoved: 'Most loved',
    fromSomeone: 'From a friend',
    friendDoor: 'Friend door',
    seeFriendDoor: (name) =>
      name === null ? 'See your friend’s door' : `See the door ${name} made`,
    seeGiverPost: 'See the intro again',
    makeThis: 'You are making this door',
    makeThisWhat: 'The others only see the intro until you have made it.',
    madeBy: (name) => `Made by ${name}`,
    made: {
      intlLocale: 'en-GB',
      title: 'Doors you make',
      task: 'Your task',
      banner: (number) => `You are making door ${String(number)}`,
      bannerEmpty: (when) => `It opens ${when} and is still empty.`,
      bannerReady: (number) => `Door ${String(number)} is ready`,
      bannerReadyWhen: (when) => `It opens ${when}. You can change it until then.`,
      bannerOpened: (number) => `Door ${String(number)} has opened. Thanks for making it!`,
      bannerLate: (number) => `Door ${String(number)} has opened, but you have not made it yet`,
      bannerLateWhat: 'The others are waiting for it. Make it now and everyone sees it right away.',
      popupLeadLate: (number) =>
        `You are making door ${String(number)} for the others. It has already opened, so make it now: everyone sees it as soon as you save.`,
      savedLate: 'Saved! Everyone can see your door now.',
      stepSaveLate: 'Tap Save. Everyone sees your door right away.',
      tileEmpty: 'Your door: tap to make it',
      tileReady: 'Your door: ready',
      start: 'Get started',
      change: 'Change',
      later: 'Later',
      close: 'Close',
      popupTitle: 'You have a task!',
      popupLead: (number, when) =>
        `You are making door ${String(number)} for the others. It opens ${when}, and then everyone sees what you made.`,
      steps: [
        'Pick what kind of door: a post, or a challenge like a poll, a quiz or a guess.',
        'Give it a title and a description.',
        'Add a photo or a GIF if you like.',
        'Tap Save. You can change the door until it opens.',
      ],
      secret:
        'It is a secret: nobody sees the door before it opens, not even the giver. When it opens, it says you made it.',
      doorTitle: 'Title',
      titlePlaceholder: 'E.g. “The summer we never forget”',
      message: 'Description',
      messagePlaceholder: 'Write something to the others …',
      removePhoto: 'Remove the photo',
      kindTitle: 'What kind of door?',
      kinds: {
        post: { label: 'Post', hint: 'A greeting, a memory, a photo' },
        poll: { label: 'Poll', hint: 'Everyone votes, the result comes tonight' },
        herd: { label: 'Follow the herd', hint: 'Points for picking what most pick' },
        quiz: { label: 'Quiz', hint: 'One answer is right' },
        guess: { label: 'Guess', hint: 'Everyone writes their answer' },
        photo: { label: 'BeReal', hint: 'Everyone takes a photo' },
      },
      question: 'The question',
      questionPlaceholder: {
        poll: 'E.g. Which Christmas film is best?',
        herd: 'E.g. Pineapple on pizza?',
        quiz: 'E.g. How many reindeer does Santa have?',
        guess: 'E.g. Who was worst at skiing last year?',
        photo: 'E.g. Take a photo of what you are eating right now',
      },
      options: 'Options',
      option: (number) => `Option ${String(number)}`,
      addOption: 'Add an option',
      removeOption: 'Remove the option',
      correct: 'Right',
      pickCorrect: 'Tap the right answer.',
      answer: 'The right answer',
      answerPlaceholder: 'What they guess',
      revealNote: 'The answers show for everyone at 20:00 the same day.',
      save: 'Save',
      saved: 'Saved! The door is ready, and you can change it until it opens.',
      done: 'Done',
      failed: 'Not saved. Try again.',
    },
    edit: 'Edit',
    remove: 'Delete',
    copy: 'Copy',
    save: 'Save',
    cancel: 'Cancel',
    edited: 'edited',
    removeConfirm: 'Delete the comment?',
    searchGifs: 'Search GIFs …',
    noGifs: 'No GIFs found.',
    activity: {
      intlLocale: 'en-GB',
      camera: {
        camera: 'Camera',
        upload: 'Upload',
        shoot: 'Take photo',
        flip: 'Flip camera',
        close: 'Close',
        cameraBlocked: 'Could not open the camera. Upload a photo instead.',
      },
      answered: (count, of) => `${String(count)} of ${String(of)} have answered`,
      revealsAt: (when) => `Answers come out ${when}`,
      revealed: 'The answers are out!',
      answerFor: (group) => `You answer for ${group}. Be honest!`,
      guessFor: (group) => `Guess what ${group} answered.`,
      notAsked: 'This time the others answer. Stay tuned!',
      madeByYou: 'You made this one, so you know the answer. Watch how the others guess!',
      changeUntil: 'You can change it until the answers come out.',
      playSeconds: (seconds) => `Play ${String(seconds)} s`,
      playAll: 'Play it all',
      soundGrows: 'The clip gets longer through the day.',
      meetupVote: (what) => `Vote for when: ${what}`,
      meetupDecided: (what, when) => `${what} at ${when}`,
      meetupNobody: 'Nobody voted, so no meetup this time.',
      meetupJoin: 'Join',
      writeHere: 'Write here …',
      send: 'Send',
      sending: 'Sending …',
      receiptPhoto: 'Your photo is in',
      receiptPair: (to) => (to === null ? 'Sent' : `Sent to ${to}`),
      receiptChoice: 'Your answer is saved',
      receiptGuess: 'Your guess is saved',
      change: 'Change',
      keep: 'Cancel',
      toComments: 'Write a comment',
      from: (name) => (name === null ? 'From someone 🤫' : `From ${name}`),
      to: (from, to) => `${from} → ${to}`,
      loneWolves: (names) => `Lone wolf: ${names}`,
      points: (names) => `Points: ${names}`,
      nobody: 'Nobody answered.',
      correct: 'Right',
      majority: 'The herd',
      updateApp: 'Update the app to see this activity.',
      failed: 'The answer was not sent. Try again.',
      takePhoto: 'Take a photo now',
      retake: 'Retake',
      late: 'late',
      uploading: 'Uploading …',
      yourGuess: 'Your guess …',
      guessed: (guess) => `You guessed “${guess}”. You can change it until the answers come out.`,
      theAnswer: (answer) => `The answer was: ${answer}`,
      searchGifs: 'Search GIFs …',
      noGifs: 'No GIFs found.',
      close: 'Close',
      telephoneStep: (step) => `Step ${String(step)} of the photo telephone`,
      secretWord: 'Your secret word – take a photo of it, without showing the word:',
      whatIsThis: 'What is this? Write what you think.',
      photographThis: 'Take a photo of:',
      nothingBefore: 'The one before you did not make it – make something up!',
      chainsTitle: 'How it went:',
    },
    openLink: 'Open the link',
    notifyTitle: 'Know when a door opens',
    notifyBody: 'Turn on notifications to get a ping whenever there is something new.',
    notifyButton: 'Turn on notifications',
    notifyOn: 'Notifications are on ✓',
    notifyBlocked: 'Notifications are off. Turn them on in your browser settings.',
    installTitle: 'Add the calendar to your Home Screen',
    installSteps: [
      'Tap Share at the bottom of Safari (the square with an arrow).',
      'Choose “Add to Home Screen”.',
      'Open the calendar from your Home Screen and turn on notifications there.',
    ],
    badLink: 'This link does not open a calendar. Use the link you were given.',
    offline: 'No connection. Trying again …',
    door: (number) => `Door ${String(number)}`,
  },
};

export const INTL_LOCALE: Readonly<Record<CalendarLocale, string>> = { nb: 'nb-NO', en: 'en-GB' };

/** A failed API request. `status` 0 means the network failed. */
export class ApiError extends Error {
  public constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
