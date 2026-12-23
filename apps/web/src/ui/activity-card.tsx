import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActivityViewDto,
  AnswerActivityRequestDto,
  CalendarAccess,
  CalendarViewerKind,
  DoorReactionsResponseDto,
  Gif,
  ReactionEmoji,
} from '@b-calendar/contracts';
import { useServices } from '../app/services';
import type { ActivityCopy } from '../shared/shared.model';
import { GifPicker, useGifsEnabled } from './gif-picker';
import { PhotoPicker } from './photo-picker';
import { ReactionBar } from './reaction-bar';
import type { ReactionCopy } from './reaction-bar';

const ICONS: Readonly<Record<string, string>> = {
  choice: '🗳️',
  pair: '💌',
  photo: '📸',
  guess: '🔍',
  telephone: '📞',
};

/** The reactions on a door's photos, and how to toggle one (null when watching). */
export interface PhotoReactions {
  readonly load: () => Promise<DoorReactionsResponseDto>;
  readonly toggle:
    ((answerId: string, emoji: ReactionEmoji) => Promise<DoorReactionsResponseDto>) | null;
}
const KNOWN = new Set(Object.keys(ICONS));
/** The kinds whose sent answer shows as a receipt; a telephone step has its own flow. */
const RECEIPT = new Set(['choice', 'pair', 'photo', 'guess']);

interface ActivityCardProps {
  readonly load: () => Promise<ActivityViewDto>;
  /** null for the follower link and the giver, who only watch. */
  readonly answer: ((answer: AnswerActivityRequestDto) => Promise<ActivityViewDto>) | null;
  /** Uploads a member's photo; null when watching. */
  readonly uploadPhoto: ((photo: File) => Promise<string>) | null;
  /** Searches GIFs to send with a message; null when there are none to search. */
  readonly searchGifs: ((query: string) => Promise<readonly Gif[]>) | null;
  readonly reactions: PhotoReactions;
  readonly copy: ActivityCopy;
  readonly reactionCopy: ReactionCopy;
  /** This member made the door (a friend door): a quiz or guess is not theirs to answer. */
  readonly madeByYou?: boolean;
}

function when(iso: string, locale: string): string {
  const date = new Date(iso);
  const sameDay = new Date().toDateString() === date.toDateString();
  return new Intl.DateTimeFormat(locale, {
    ...(sameDay ? {} : { weekday: 'long' }),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

/**
 * A door's activity: the question and the options, or whom to write to; how many have answered;
 * and, from the reveal, the results with bars that grow in.
 */
export function ActivityCard({
  load,
  answer,
  uploadPhoto,
  searchGifs,
  reactions,
  copy,
  reactionCopy,
  madeByYou = false,
}: ActivityCardProps) {
  const [attached, setAttached] = useState<string | null>(null);
  const [pickingGif, setPickingGif] = useState(false);
  const [view, setView] = useState<ActivityViewDto | null>(null);
  const [reacted, setReacted] = useState<DoorReactionsResponseDto | null>(null);
  const [uploading, setUploading] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Changing an answer already sent: the form instead of the receipt.
  const [editing, setEditing] = useState(false);
  // Just sent: the receipt pops in.
  const [fresh, setFresh] = useState(false);
  // The option being sent, which spins.
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    load().then(
      (loaded) => {
        setView(loaded);
        setText(loaded.mine?.text ?? '');
      },
      () => undefined,
    );
  }, [load]);

  const { load: loadReactions } = reactions;
  const revealed = view?.revealed === true && view.kind === 'photo';
  useEffect(() => {
    if (revealed) {
      loadReactions().then(setReacted, () => undefined);
    }
  }, [revealed, loadReactions]);

  // Reload at the reveal, so it happens in front of whoever is looking.
  useEffect(() => {
    if (view === null || view.revealed) {
      return;
    }
    const wait = Date.parse(view.revealAt) - Date.now() + 1500;
    if (wait > 2 ** 31 - 1) {
      return;
    }
    const timer = window.setTimeout(
      () => {
        load().then(setView, () => undefined);
      },
      Math.max(0, wait),
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [view, load]);

  if (view === null) {
    return null;
  }
  if (!KNOWN.has(view.kind)) {
    return <section className="activity">{copy.updateApp}</section>;
  }

  const send = (body: AnswerActivityRequestDto) => {
    if (answer === null) {
      return;
    }
    setBusy(true);
    setError(null);
    answer(body)
      .then(
        (next) => {
          setView(next);
          setEditing(false);
          setFresh(true);
          setAttached(null);
        },
        () => {
          setError(copy.failed);
        },
      )
      .finally(() => {
        setBusy(false);
        setPending(null);
      });
  };
  const canAnswer = view.canAnswer && answer !== null;
  const results = view.results;
  const top = Math.max(1, ...(results?.tally.map((entry) => entry.count) ?? [0]));
  const mine = view.mine;
  // Once sent, the answer shows as a receipt, with a way to change it until the reveal.
  const receipt = mine !== null && results === null && !editing && RECEIPT.has(view.kind);
  const sendLabel = busy ? copy.sending : copy.send;
  const toComments = () => {
    const comments = document.querySelector('.comments');
    comments?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    comments?.querySelector<HTMLElement>('textarea, input')?.focus({ preventScroll: true });
  };

  return (
    <section
      className={`activity activity--${view.kind}${view.revealed ? ' activity--revealed' : ''}`}
    >
      <h3 className="activity__prompt">
        {view.prompt}
        {view.kind === 'pair' && view.pairedWith !== null && (
          <strong className="activity__to"> {view.pairedWith}</strong>
        )}
      </h3>
      <p className="activity__status">
        {view.revealed ? copy.revealed : copy.revealsAt(when(view.revealAt, copy.intlLocale))}
        {' · '}
        {copy.answered(view.answered, view.expected)}
      </p>

      {view.sound !== null && (
        <RiddleSound
          url={view.sound.url}
          opensAt={view.opensAt}
          revealAt={view.revealAt}
          revealed={view.revealed}
          copy={copy}
        />
      )}

      {view.meetup !== null &&
        (view.revealed ? (
          <div className="activity__meetup">
            {view.meetup.at === null ? (
              <p className="activity__hint">{copy.meetupNobody}</p>
            ) : (
              <>
                <p className="activity__meetup-when">
                  {copy.meetupDecided(view.meetup.what, when(view.meetup.at, copy.intlLocale))}
                </p>
                {view.meetup.link !== null && (
                  <a className="button" href={view.meetup.link} target="_blank" rel="noreferrer">
                    {copy.meetupJoin}
                  </a>
                )}
              </>
            )}
          </div>
        ) : (
          <p className="activity__role">{copy.meetupVote(view.meetup.what)}</p>
        ))}

      {view.image !== null && (
        <RiddleImage
          url={view.image.url}
          effect={view.image.effect}
          opensAt={view.opensAt}
          revealAt={view.revealAt}
          revealed={view.revealed}
        />
      )}

      {view.role === 'answer' && view.answerGroup !== null && !view.revealed && (
        <p className="activity__role">{copy.answerFor(view.answerGroup)}</p>
      )}
      {view.role === 'guess' && view.answerGroup !== null && !view.revealed && (
        <p className="activity__role">{copy.guessFor(view.answerGroup)}</p>
      )}
      {answer !== null && !view.canAnswer && !view.revealed && view.mine === null && (
        <p className="activity__role">{madeByYou ? copy.madeByYou : copy.notAsked}</p>
      )}

      {receipt && (
        <div className={`receipt${fresh ? ' receipt--fresh' : ''}`} role="status">
          <p className="receipt__title">
            <span className="receipt__tick" aria-hidden="true">
              ✓
            </span>
            {view.kind === 'photo'
              ? copy.receiptPhoto
              : view.kind === 'pair'
                ? copy.receiptPair(view.pairedWith)
                : view.kind === 'guess'
                  ? copy.receiptGuess
                  : copy.receiptChoice}
          </p>
          {mine.mediaUrl !== null && <img className="receipt__photo" src={mine.mediaUrl} alt="" />}
          {mine.choice !== null && <p className="receipt__answer">{mine.choice}</p>}
          {mine.text !== null && (
            <p className="receipt__answer">
              {view.kind === 'guess' ? `«${mine.text}»` : mine.text}
            </p>
          )}
          {canAnswer && <p className="receipt__note">{copy.changeUntil}</p>}
          <div className="receipt__actions">
            {canAnswer && (
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => {
                  setText(mine.text ?? '');
                  setAttached(view.kind === 'pair' ? mine.mediaUrl : null);
                  setFresh(false);
                  setEditing(true);
                }}
              >
                {view.kind === 'photo' ? copy.retake : copy.change}
              </button>
            )}
            <button type="button" className="button button--small" onClick={toComments}>
              {copy.toComments} ↓
            </button>
          </div>
        </div>
      )}

      {view.kind === 'choice' && results === null && !receipt && (
        <div className="activity__options">
          {view.options.map((option) => (
            <button
              key={option}
              type="button"
              className={`activity__option${view.mine?.choice === option ? ' activity__option--mine' : ''}${pending === option ? ' activity__option--pending' : ''}`}
              disabled={!canAnswer || busy}
              aria-pressed={view.mine?.choice === option}
              aria-busy={pending === option}
              onClick={() => {
                setPending(option);
                send({ choice: option });
              }}
            >
              {option}
            </button>
          ))}
        </div>
      )}

      {view.kind === 'choice' && results !== null && (
        <ul className="activity__tally">
          {results.tally.map((entry, index) => {
            const right = results.correct.some(
              (correct) => correct.toLowerCase() === entry.option.toLowerCase(),
            );
            return (
              <li
                key={entry.option}
                className={`activity__bar${right ? ' activity__bar--right' : ''}${view.mine?.choice === entry.option ? ' activity__bar--mine' : ''}`}
                style={
                  {
                    '--share': entry.count / top,
                    '--delay': `${String(index * 120)}ms`,
                  } as React.CSSProperties
                }
              >
                <span className="activity__fill" aria-hidden="true" />
                <span className="activity__label">
                  {right ? '✓ ' : ''}
                  {entry.option}
                </span>
                <span className="activity__count">{entry.count}</span>
                {entry.names.length > 0 && (
                  <span className="activity__names">{entry.names.join(', ')}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {results !== null && results.loneWolves.length > 0 && (
        <p className="activity__note">{copy.loneWolves(results.loneWolves.join(', '))}</p>
      )}
      {results !== null && results.points.length > 0 && (
        <p className="activity__note">
          {copy.points(results.points.map((entry) => entry.name).join(', '))}
        </p>
      )}
      {results !== null &&
        view.kind === 'choice' &&
        results.tally.every((entry) => entry.count === 0) && (
          <p className="activity__note">{copy.nobody}</p>
        )}

      {view.kind === 'telephone' && view.telephone !== null && (
        <div className="activity__telephone">
          <p className="activity__role">{copy.telephoneStep(view.telephone.step + 1)}</p>
          {view.telephone.word !== null && (
            <p className="activity__word">
              {copy.secretWord} <strong>{view.telephone.word}</strong>
            </p>
          )}
          {view.telephone.previous?.mediaUrl != null && (
            <figure className="activity__mine">
              <img src={view.telephone.previous.mediaUrl} alt="" />
              <figcaption>{copy.whatIsThis}</figcaption>
            </figure>
          )}
          {view.telephone.previous?.text != null && (
            <p className="activity__word">
              {copy.photographThis} <strong>«{view.telephone.previous.text}»</strong>
            </p>
          )}
          {view.telephone.step > 0 && view.telephone.previous === null && canAnswer && (
            <p className="activity__hint">{copy.nothingBefore}</p>
          )}
          {view.telephone.expects === 'text' && canAnswer && (
            <form
              className="activity__guess"
              onSubmit={(event) => {
                event.preventDefault();
                if (text.trim() !== '') {
                  send({ text: text.trim() });
                }
              }}
            >
              <input
                className="activity__guess-input"
                value={text}
                maxLength={120}
                placeholder={copy.yourGuess}
                onChange={(event) => {
                  setText(event.target.value);
                }}
              />
              <button
                className={`button${busy ? ' button--busy' : ''}`}
                type="submit"
                disabled={busy || text.trim() === ''}
              >
                {sendLabel}
              </button>
            </form>
          )}
          {view.mine?.text != null && view.telephone.expects === 'text' && (
            <p className="activity__hint">{copy.guessed(view.mine.text)}</p>
          )}
          {view.telephone.chains !== null && (
            <div className="activity__chains">
              <p className="activity__answer">{copy.chainsTitle}</p>
              {view.telephone.chains.map((chain, index) => (
                <ol
                  key={index}
                  className="activity__chain"
                  style={{ '--delay': `${String(index * 400)}ms` } as React.CSSProperties}
                >
                  <li className="activity__link activity__link--word">🤫 {chain.word}</li>
                  {chain.steps.map((link, at) => (
                    <li key={at} className="activity__link">
                      <span className="activity__from">{link.name}</span>
                      {link.mediaUrl !== null && <img src={link.mediaUrl} alt="" loading="lazy" />}
                      {link.text !== null && <strong>«{link.text}»</strong>}
                      {link.mediaUrl === null && link.text === null && <span>…</span>}
                    </li>
                  ))}
                </ol>
              ))}
            </div>
          )}
        </div>
      )}

      {(view.kind === 'photo' || view.telephone?.expects === 'photo') &&
        canAnswer &&
        !receipt &&
        uploadPhoto !== null && (
          <div className="activity__camera">
            <PhotoPicker
              copy={copy.camera}
              look="primary"
              facing={view.kind === 'photo' ? 'user' : 'environment'}
              cameraLabel={
                uploading || busy
                  ? copy.uploading
                  : view.mine === null
                    ? copy.takePhoto
                    : copy.retake
              }
              disabled={busy || uploading}
              onPick={(file) => {
                setUploading(true);
                setError(null);
                uploadPhoto(file)
                  .then((mediaUrl) => {
                    send({ mediaUrl });
                  })
                  .catch(() => {
                    setError(copy.failed);
                  })
                  .finally(() => {
                    setUploading(false);
                  });
              }}
            />
          </div>
        )}
      {view.kind === 'telephone' && results === null && view.mine?.mediaUrl != null && (
        <figure className="activity__mine">
          <img src={view.mine.mediaUrl} alt="" />
        </figure>
      )}
      {view.kind === 'photo' && results === null && (
        <div className="activity__hidden" aria-hidden="true">
          {Array.from(
            { length: Math.max(0, view.answered - (view.mine === null ? 0 : 1)) },
            (_, i) => (
              <span key={i} className="activity__hidden-card">
                🤫
              </span>
            ),
          )}
        </div>
      )}
      {view.kind === 'photo' && results !== null && (
        <div className="activity__photos">
          {results.answers.map((photo, index) => (
            <figure
              key={photo.id}
              className="activity__photo"
              style={{ '--delay': `${String(index * 260)}ms` } as React.CSSProperties}
            >
              {photo.mediaUrl !== null && <img src={photo.mediaUrl} alt="" loading="lazy" />}
              <figcaption>
                <strong>{photo.name}</strong>
                {photo.late && <span className="activity__late">{copy.late}</span>}
              </figcaption>
              <ReactionBar
                summaries={reacted?.answers[photo.id] ?? []}
                onToggle={
                  reactions.toggle === null
                    ? null
                    : (emoji) => {
                        reactions.toggle?.(photo.id, emoji).then(setReacted, () => undefined);
                      }
                }
                copy={reactionCopy}
                small
              />
            </figure>
          ))}
        </div>
      )}

      {view.kind === 'guess' && canAnswer && !receipt && (
        <form
          className="activity__guess"
          onSubmit={(event) => {
            event.preventDefault();
            if (text.trim() !== '') {
              send({ text: text.trim() });
            }
          }}
        >
          <input
            className="activity__guess-input"
            value={text}
            maxLength={120}
            placeholder={copy.yourGuess}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          <button
            className={`button${busy ? ' button--busy' : ''}`}
            type="submit"
            disabled={busy || text.trim() === ''}
          >
            {sendLabel}
          </button>
        </form>
      )}
      {view.kind === 'guess' && results !== null && (
        <>
          <p className="activity__answer">{copy.theAnswer(results.correct[0] ?? '')}</p>
          <ul className="activity__guesses">
            {results.answers.map((guess, index) => (
              <li
                key={guess.id}
                className={`activity__guessed${guess.right === true ? ' activity__guessed--right' : ''}`}
                style={{ '--delay': `${String(index * 120)}ms` } as React.CSSProperties}
              >
                <span>{guess.right === true ? '✅' : '❌'}</span>
                <strong>{guess.name}</strong>
                <span>{guess.text}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {view.kind === 'pair' && canAnswer && !receipt && (
        <form
          className="activity__write"
          onSubmit={(event) => {
            event.preventDefault();
            if (text.trim() !== '' || attached !== null) {
              send({
                ...(text.trim() === '' ? {} : { text: text.trim() }),
                ...(attached === null ? {} : { mediaUrl: attached }),
              });
            }
          }}
        >
          <textarea
            className="comments__input"
            value={text}
            maxLength={1000}
            rows={3}
            placeholder={copy.writeHere}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          {attached !== null && (
            <figure className="activity__attached">
              <img src={attached} alt="" />
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => {
                  setAttached(null);
                }}
              >
                ×
              </button>
            </figure>
          )}
          <div className="activity__write-actions">
            {uploadPhoto !== null && (
              <PhotoPicker
                copy={copy.camera}
                facing="environment"
                disabled={uploading}
                onPick={(file) => {
                  setUploading(true);
                  uploadPhoto(file)
                    .then(setAttached)
                    .catch(() => {
                      setError(copy.failed);
                    })
                    .finally(() => {
                      setUploading(false);
                    });
                }}
              />
            )}
            {searchGifs !== null && (
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => {
                  setPickingGif(true);
                }}
              >
                GIF
              </button>
            )}
            <button
              className={`button${busy ? ' button--busy' : ''}`}
              type="submit"
              disabled={busy || uploading || (text.trim() === '' && attached === null)}
            >
              {uploading ? copy.uploading : sendLabel}
            </button>
          </div>
          {pickingGif && searchGifs !== null && (
            <GifPicker
              search={searchGifs}
              copy={copy}
              onClose={() => {
                setPickingGif(false);
              }}
              onPick={(gif) => {
                setAttached(gif.url);
                setPickingGif(false);
              }}
            />
          )}
        </form>
      )}
      {view.received.map((message, index) => (
        <blockquote className="activity__letter" key={index}>
          <span className="activity__from">{copy.from(message.from)}</span>
          {message.mediaUrl !== null && <img src={message.mediaUrl} alt="" loading="lazy" />}
          {message.text}
        </blockquote>
      ))}
      {results?.pairs.map((message, index) => (
        <blockquote className="activity__letter activity__letter--public" key={index}>
          <span className="activity__from">{copy.to(message.from ?? '🤫', message.to)}</span>
          {message.mediaUrl !== null && <img src={message.mediaUrl} alt="" loading="lazy" />}
          {message.text}
        </blockquote>
      ))}
      {editing && results === null && (
        <button
          type="button"
          className="activity__keep"
          onClick={() => {
            setEditing(false);
          }}
        >
          {copy.keep}
        </button>
      )}
      {error !== null && <p className="error">{error}</p>}
    </section>
  );
}

/** The activity on a member's calendar or the follower link: by door number, with the key. */
export function RecipientActivity({
  access,
  number,
  viewer,
  copy,
  reactionCopy,
  madeByYou = false,
}: {
  readonly access: CalendarAccess;
  readonly number: number;
  readonly viewer: CalendarViewerKind;
  /** This member made the door (a friend door). */
  readonly madeByYou?: boolean;
  readonly copy: ActivityCopy;
  readonly reactionCopy: ReactionCopy;
}) {
  const { calendars, images } = useServices();
  const member = viewer === 'member';
  const load = useCallback(() => calendars.activity(access, number), [calendars, access, number]);
  const answer = useCallback(
    (body: AnswerActivityRequestDto) => calendars.answer(access, number, body),
    [calendars, access, number],
  );
  const uploadPhoto = useCallback(
    async (photo: File) => calendars.uploadPhoto(access, await images.resize(photo, 1600)),
    [calendars, images, access],
  );
  const loadReactions = useCallback(
    () => calendars.reactions(access, number),
    [calendars, access, number],
  );
  const toggle = useCallback(
    (answerId: string, emoji: ReactionEmoji) =>
      calendars.react(access, number, { commentId: null, answerId, emoji }),
    [calendars, access, number],
  );
  const reactions = useMemo(
    () => ({ load: loadReactions, toggle: member ? toggle : null }),
    [loadReactions, toggle, member],
  );
  const gifsEnabled = useGifsEnabled();
  const searchGifs = useCallback(
    (query: string) => calendars.gifs(access, query),
    [calendars, access],
  );
  return (
    <ActivityCard
      load={load}
      answer={member ? answer : null}
      uploadPhoto={member ? uploadPhoto : null}
      searchGifs={member && gifsEnabled ? searchGifs : null}
      reactions={reactions}
      copy={copy}
      reactionCopy={reactionCopy}
      madeByYou={madeByYou}
    />
  );
}

/** The activity in the giver's preview: every answer, also before the reveal. */
export function GiverActivity({
  doorId,
  copy,
  reactionCopy,
}: {
  readonly doorId: string;
  readonly copy: ActivityCopy;
  readonly reactionCopy: ReactionCopy;
}) {
  const { admin } = useServices();
  const load = useCallback(() => admin.doorActivity(doorId), [admin, doorId]);
  const loadReactions = useCallback(() => admin.doorReactions(doorId), [admin, doorId]);
  const toggle = useCallback(
    (answerId: string, emoji: ReactionEmoji) =>
      admin.react(doorId, { commentId: null, answerId, emoji }),
    [admin, doorId],
  );
  const reactions = useMemo(() => ({ load: loadReactions, toggle }), [loadReactions, toggle]);
  return (
    <ActivityCard
      load={load}
      answer={null}
      uploadPhoto={null}
      searchGifs={null}
      reactions={reactions}
      copy={copy}
      reactionCopy={reactionCopy}
    />
  );
}

/** How much of a sound riddle plays, from the door's opening to the reveal. */
const SOUND_STEPS = [1, 2, 4, 8, 16] as const;

/**
 * A sound riddle: a play button that plays only the clip's first second at first, then two,
 * four … as the reveal comes closer; all of it from the reveal.
 */
function RiddleSound({
  url,
  opensAt,
  revealAt,
  revealed,
  copy,
}: {
  readonly url: string;
  readonly opensAt: string;
  readonly revealAt: string;
  readonly revealed: boolean;
  readonly copy: ActivityCopy;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const start = Date.parse(opensAt);
  const end = Date.parse(revealAt);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (revealed) {
      return;
    }
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, RIDDLE_TICK_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [revealed]);
  const progress = end <= start ? 1 : Math.min(0.999, Math.max(0, (now - start) / (end - start)));
  const seconds = revealed
    ? null
    : (SOUND_STEPS[Math.floor(progress * SOUND_STEPS.length)] ?? SOUND_STEPS[0]);
  useEffect(() => {
    if (!playing || seconds === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      audio.current?.pause();
    }, seconds * 1000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [playing, seconds]);
  return (
    <div className="activity__sound">
      <audio
        ref={audio}
        src={url}
        preload="auto"
        onPlay={() => {
          setPlaying(true);
        }}
        onPause={() => {
          setPlaying(false);
        }}
        onEnded={() => {
          setPlaying(false);
        }}
      />
      <button
        type="button"
        className={`activity__play${playing ? ' activity__play--on' : ''}`}
        onClick={() => {
          const element = audio.current;
          if (element === null) {
            return;
          }
          if (playing) {
            element.pause();
            return;
          }
          element.currentTime = 0;
          void element.play();
        }}
      >
        <span className="activity__play-icon" aria-hidden="true">
          {playing ? '❚❚' : '▶'}
        </span>
        {seconds === null ? copy.playAll : copy.playSeconds(seconds)}
      </button>
      {seconds !== null && <p className="activity__hint">{copy.soundGrows}</p>}
    </div>
  );
}

/** Seconds between redraws of a clearing riddle photo. */
const RIDDLE_TICK_MS = 20_000;

/**
 * A riddle photo: very blurred, or zoomed in on its middle, at the door's opening, and clearer
 * bit by bit until the reveal, when it is as it is.
 */
function RiddleImage({
  url,
  effect,
  opensAt,
  revealAt,
  revealed,
}: {
  readonly url: string;
  readonly effect: string;
  readonly opensAt: string;
  readonly revealAt: string;
  readonly revealed: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (revealed) {
      return;
    }
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, RIDDLE_TICK_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [revealed]);
  const start = Date.parse(opensAt);
  const end = Date.parse(revealAt);
  const progress =
    revealed || end <= start ? 1 : Math.min(1, Math.max(0, (now - start) / (end - start)));
  const hidden = 1 - progress;
  const style: React.CSSProperties =
    effect === 'blur'
      ? { filter: `blur(${String(Math.round(28 * hidden))}px)` }
      : effect === 'zoom'
        ? { transform: `scale(${String(1 + 5 * hidden)})` }
        : {};
  return (
    <div className="activity__riddle">
      <img src={url} alt="" style={style} />
    </div>
  );
}
