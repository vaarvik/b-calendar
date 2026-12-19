import { useCallback, useEffect, useState } from 'react';
import type {
  CalendarAccess,
  DoorActivitySettings,
  GiftContent,
  MadeDoorDto,
} from '@b-calendar/contracts';
import { useServices } from '../app/services';
import { GIFT_KINDS } from '../shared/shared.model';
import type { CameraCopy, GiftKind, MadeCopy } from '../shared/shared.model';
import { PhotoPicker } from './photo-picker';
import { GifPicker, useGifsEnabled } from './gif-picker';

const WHEN = {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
} as const;

interface GifCopy {
  readonly searchGifs: string;
  readonly noGifs: string;
  readonly close: string;
  readonly camera: CameraCopy;
}

/** The challenge as the friend fills it in; only the fields of its kind count. */
interface Challenge {
  readonly kind: GiftKind;
  readonly prompt: string;
  readonly options: readonly string[];
  readonly correct: string | null;
  readonly answer: string;
}

const PLAIN: Challenge = { kind: 'post', prompt: '', options: ['', ''], correct: null, answer: '' };

function challengeOf(settings: DoorActivitySettings | null | undefined): Challenge {
  const activity = settings?.activity;
  switch (activity?.kind) {
    case 'choice':
      return {
        ...PLAIN,
        kind:
          activity.scoring === 'correct'
            ? 'quiz'
            : activity.scoring === 'majority'
              ? 'herd'
              : 'poll',
        prompt: activity.prompt,
        options: activity.options.length >= 2 ? activity.options : [...activity.options, ''],
        correct: activity.correct,
      };
    case 'guess':
      return { ...PLAIN, kind: 'guess', prompt: activity.prompt, answer: activity.answer };
    case 'photo':
      return { ...PLAIN, kind: 'photo', prompt: activity.prompt };
    default:
      return PLAIN;
  }
}

/**
 * Answers come out at 20:00 on the day the door opens, or two hours after a late opening; a door
 * made after it opened gets at least two hours from now.
 */
function revealAfterMinutes(opensAt: string): number {
  const open = new Date(opensAt);
  const evening = new Date(open);
  evening.setHours(20, 0, 0, 0);
  const minutes = Math.round((evening.getTime() - open.getTime()) / 60_000);
  const sinceOpen = Math.round((Date.now() - open.getTime()) / 60_000);
  return Math.max(minutes >= 60 ? minutes : 120, sinceOpen + 120);
}

/** The door's activity from the challenge; null for a plain post or one not filled in. */
function settingsOf(challenge: Challenge, opensAt: string): DoorActivitySettings | null {
  const prompt = challenge.prompt.trim();
  const options = challenge.options
    .map((option) => option.trim())
    .filter((option) => option !== '');
  const base = { revealAfterMinutes: revealAfterMinutes(opensAt), image: null, sound: null };
  switch (challenge.kind) {
    case 'post':
      return null;
    case 'poll':
    case 'herd':
    case 'quiz': {
      const scoring =
        challenge.kind === 'quiz' ? 'correct' : challenge.kind === 'herd' ? 'majority' : 'none';
      const correct =
        challenge.kind === 'quiz' &&
        challenge.correct !== null &&
        options.includes(challenge.correct.trim())
          ? challenge.correct.trim()
          : null;
      if (prompt === '' || options.length < 2 || (challenge.kind === 'quiz' && correct === null)) {
        return null;
      }
      return {
        ...base,
        activity: {
          kind: 'choice',
          prompt,
          options,
          optionsFromMembers: false,
          scoring,
          correct,
          answerGroup: null,
          guessGroup: null,
          meetup: null,
        },
      };
    }
    case 'guess':
      return prompt === '' || challenge.answer.trim() === ''
        ? null
        : {
            ...base,
            activity: { kind: 'guess', prompt, answer: challenge.answer.trim(), alsoAccepted: [] },
          };
    case 'photo':
      return prompt === ''
        ? null
        : { ...base, activity: { kind: 'photo', prompt, onTimeMinutes: 10 } };
  }
}

/** Which door's popup is open, and whether it starts on the explanation or the form. */
export interface MadeDoorsOpen {
  readonly doorId: string;
  readonly intro: boolean;
}

export interface MadeDoorsState {
  readonly doors: readonly MadeDoorDto[];
  readonly setDoors: (update: (current: readonly MadeDoorDto[]) => readonly MadeDoorDto[]) => void;
  readonly open: MadeDoorsOpen | null;
  readonly setOpen: (open: MadeDoorsOpen | null) => void;
}

/**
 * The doors this member makes, loaded once per link, and which popup is open. The calendar holds
 * it, so tapping one's own locked hatch opens its popup too. The popup opens by itself once per
 * visit while a door is still empty.
 */
export function useMadeDoors(access: CalendarAccess | null, member: boolean): MadeDoorsState {
  const { calendars } = useServices();
  const [doors, setDoors] = useState<readonly MadeDoorDto[]>([]);
  const [open, setOpen] = useState<MadeDoorsOpen | null>(null);
  useEffect(() => {
    if (access === null || !member) {
      return;
    }
    calendars.madeDoors(access).then(
      (loaded) => {
        setDoors(loaded);
        const empty = loaded.find((door) => door.content === null);
        if (empty !== undefined) {
          setOpen({ doorId: empty.doorId, intro: true });
        }
      },
      () => undefined,
    );
  }, [calendars, access, member]);
  return { doors, setDoors, open, setOpen };
}

/**
 * The doors a member makes for the others: a banner per door at the top of the calendar, and a
 * popup that says what to do, step by step, with the form. "Later" leaves the banner. Nothing
 * when they make no door.
 */
export function MadeDoors({
  access,
  made,
  copy,
  gifCopy,
  onSaved,
}: {
  readonly access: CalendarAccess;
  readonly made: MadeDoorsState;
  /** A door was saved: the calendar shows a late one right away. */
  readonly onSaved: () => void;
  readonly copy: MadeCopy;
  readonly gifCopy: GifCopy;
}) {
  const { doors, setDoors, open, setOpen } = made;
  const close = useCallback(() => {
    setOpen(null);
  }, [setOpen]);
  if (doors.length === 0) {
    return null;
  }
  const when = (door: MadeDoorDto) =>
    new Intl.DateTimeFormat(copy.intlLocale, WHEN).format(Date.parse(door.opensAt));
  const shown = open === null ? undefined : doors.find((door) => door.doorId === open.doorId);
  return (
    <section className="made" aria-label={copy.title}>
      {doors.map((door) =>
        door.opened && door.content !== null ? (
          <p key={door.doorId} className="made__done">
            {copy.bannerOpened(door.number)}
          </p>
        ) : (
          <div
            key={door.doorId}
            className={`made__banner${door.content === null ? ' made__banner--empty' : ''}`}
          >
            <div className="made__text">
              <span className="made__task">{copy.task}</span>
              <strong>
                {door.content !== null
                  ? copy.bannerReady(door.number)
                  : door.opened
                    ? copy.bannerLate(door.number)
                    : copy.banner(door.number)}
              </strong>
              <span>
                {door.content !== null
                  ? copy.bannerReadyWhen(when(door))
                  : door.opened
                    ? copy.bannerLateWhat
                    : copy.bannerEmpty(when(door))}
              </span>
            </div>
            <button
              type="button"
              className={`button${door.content === null ? '' : ' button--ghost'}`}
              onClick={() => {
                setOpen({ doorId: door.doorId, intro: door.content === null });
              }}
            >
              {door.content === null ? copy.start : copy.change}
            </button>
          </div>
        ),
      )}
      {open !== null && shown !== undefined && (
        <MadeDoorSheet
          key={shown.doorId}
          access={access}
          door={shown}
          when={when(shown)}
          intro={open.intro}
          copy={copy}
          gifCopy={gifCopy}
          onClose={close}
          onSaved={(content) => {
            setDoors((current) =>
              current.map((other) =>
                other.doorId === shown.doorId ? { ...other, content } : other,
              ),
            );
            onSaved();
          }}
        />
      )}
    </section>
  );
}

/** The popup: first what the task is, then the form; saving keeps it open to say it worked. */
function MadeDoorSheet({
  access,
  door,
  when,
  intro,
  copy,
  gifCopy,
  onClose,
  onSaved,
}: {
  readonly access: CalendarAccess;
  readonly door: MadeDoorDto;
  readonly when: string;
  readonly intro: boolean;
  readonly copy: MadeCopy;
  readonly gifCopy: GifCopy;
  readonly onClose: () => void;
  readonly onSaved: (content: NonNullable<MadeDoorDto['content']>) => void;
}) {
  const { calendars, images } = useServices();
  const [step, setStep] = useState<'intro' | 'form'>(intro ? 'intro' : 'form');
  const [title, setTitle] = useState(door.content?.title ?? '');
  const [message, setMessage] = useState(door.content?.message ?? '');
  const [imageUrl, setImageUrl] = useState<string | null>(door.content?.imageUrl ?? null);
  const [challenge, setChallenge] = useState<Challenge>(() => challengeOf(door.content?.activity));
  const [state, setState] = useState<'idle' | 'busy' | 'saved' | 'failed'>('idle');
  const activity = settingsOf(challenge, door.opensAt);
  const ready = title.trim() !== '' && (challenge.kind === 'post' || activity !== null);
  const change = (next: Partial<Challenge>) => {
    setChallenge((current) => ({ ...current, ...next }));
    setState('idle');
  };
  const [pickingGif, setPickingGif] = useState(false);
  const gifsEnabled = useGifsEnabled();
  const searchGifs = useCallback(
    (query: string) => calendars.gifs(access, query),
    [calendars, access],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [onClose]);

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={copy.banner(door.number)}>
      <button className="sheet__backdrop" aria-label={copy.close} onClick={onClose} />
      <div className="sheet__panel made__sheet">
        <div className="sheet__header">
          <span className="sheet__number">{copy.task}</span>
          <button className="sheet__close" onClick={onClose} aria-label={copy.close}>
            ✕
          </button>
        </div>
        {step === 'intro' ? (
          <div className="made__intro-step">
            <h2 className="made__heading">{copy.popupTitle}</h2>
            <p className="made__lead">
              {door.opened ? copy.popupLeadLate(door.number) : copy.popupLead(door.number, when)}
            </p>
            <ol className="made__steps">
              {(door.opened ? [...copy.steps.slice(0, -1), copy.stepSaveLate] : copy.steps).map(
                (line) => (
                  <li key={line}>{line}</li>
                ),
              )}
            </ol>
            {!door.opened && <p className="made__secret">{copy.secret}</p>}
            <div className="made__actions">
              <button type="button" className="button button--ghost" onClick={onClose}>
                {copy.later}
              </button>
              <button
                type="button"
                className="button"
                onClick={() => {
                  setStep('form');
                }}
              >
                {copy.start}
              </button>
            </div>
          </div>
        ) : (
          <form
            className="made__form"
            onSubmit={(event) => {
              event.preventDefault();
              setState('busy');
              const content: GiftContent = { title: title.trim(), message, imageUrl, activity };
              calendars.writeMadeDoor(access, door.doorId, content).then(
                () => {
                  setState('saved');
                  onSaved(content);
                },
                () => {
                  setState('failed');
                },
              );
            }}
          >
            <h2 className="made__heading">{copy.banner(door.number)}</h2>
            <p className="made__lead">{copy.bannerReadyWhen(when)}</p>
            <fieldset className="made__kinds">
              <legend>{copy.kindTitle}</legend>
              {GIFT_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className={`made__kind${challenge.kind === kind ? ' made__kind--on' : ''}`}
                  aria-pressed={challenge.kind === kind}
                  onClick={() => {
                    change({ kind });
                  }}
                >
                  <strong>{copy.kinds[kind].label}</strong>
                  <span>{copy.kinds[kind].hint}</span>
                </button>
              ))}
            </fieldset>
            <label className="field">
              {copy.doorTitle}
              <input
                value={title}
                maxLength={120}
                placeholder={copy.titlePlaceholder}
                onChange={(event) => {
                  setTitle(event.target.value);
                  setState('idle');
                }}
              />
            </label>
            <label className="field">
              {copy.message}
              <textarea
                value={message}
                rows={5}
                maxLength={5000}
                placeholder={copy.messagePlaceholder}
                onChange={(event) => {
                  setMessage(event.target.value);
                  setState('idle');
                }}
              />
            </label>
            {challenge.kind !== 'post' && (
              <ChallengeFields challenge={challenge} copy={copy} onChange={change} />
            )}
            {imageUrl !== null && <img className="made__image" src={imageUrl} alt="" />}
            <div className="made__media">
              <PhotoPicker
                copy={gifCopy.camera}
                facing="environment"
                disabled={state === 'busy'}
                onPick={(file) => {
                  setState('busy');
                  images
                    .resize(file, 1600)
                    .then((resized) => calendars.uploadPhoto(access, resized))
                    .then(
                      (url) => {
                        setImageUrl(url);
                        setState('idle');
                      },
                      () => {
                        setState('failed');
                      },
                    );
                }}
              />
              {gifsEnabled && (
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
              {imageUrl !== null && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => {
                    setImageUrl(null);
                    setState('idle');
                  }}
                >
                  {copy.removePhoto}
                </button>
              )}
            </div>
            {state === 'saved' && (
              <p className="made__saved">{door.opened ? copy.savedLate : copy.saved}</p>
            )}
            {state === 'failed' && <p className="error">{copy.failed}</p>}
            <div className="made__actions">
              {state === 'saved' ? (
                <button type="button" className="button" onClick={onClose}>
                  {copy.done}
                </button>
              ) : (
                <button className="button" type="submit" disabled={state === 'busy' || !ready}>
                  {copy.save}
                </button>
              )}
            </div>
            {pickingGif && (
              <GifPicker
                search={searchGifs}
                copy={gifCopy}
                onClose={() => {
                  setPickingGif(false);
                }}
                onPick={(gif) => {
                  setImageUrl(gif.url);
                  setPickingGif(false);
                  setState('idle');
                }}
              />
            )}
          </form>
        )}
      </div>
    </div>
  );
}

/** What a challenge needs: the question, and the options or the right answer. */
function ChallengeFields({
  challenge,
  copy,
  onChange,
}: {
  readonly challenge: Challenge;
  readonly copy: MadeCopy;
  readonly onChange: (next: Partial<Challenge>) => void;
}) {
  if (challenge.kind === 'post') {
    return null;
  }
  const choice =
    challenge.kind === 'poll' || challenge.kind === 'herd' || challenge.kind === 'quiz';
  return (
    <div className="made__challenge">
      <label className="field">
        {copy.question}
        <input
          value={challenge.prompt}
          maxLength={300}
          placeholder={copy.questionPlaceholder[challenge.kind]}
          onChange={(event) => {
            onChange({ prompt: event.target.value });
          }}
        />
      </label>
      {choice && (
        <div className="made__options">
          <span className="made__label">{copy.options}</span>
          {challenge.kind === 'quiz' && <span className="made__hint">{copy.pickCorrect}</span>}
          {challenge.options.map((option, index) => {
            const right =
              challenge.kind === 'quiz' && option.trim() !== '' && challenge.correct === option;
            return (
              <div key={index} className="made__option">
                {challenge.kind === 'quiz' && (
                  <button
                    type="button"
                    className={`made__right${right ? ' made__right--on' : ''}`}
                    aria-pressed={right}
                    aria-label={copy.correct}
                    onClick={() => {
                      onChange({ correct: option });
                    }}
                  >
                    {copy.correct}
                  </button>
                )}
                <input
                  value={option}
                  maxLength={80}
                  placeholder={copy.option(index + 1)}
                  aria-label={copy.option(index + 1)}
                  onChange={(event) => {
                    const options = challenge.options.map((other, at) =>
                      at === index ? event.target.value : other,
                    );
                    onChange({
                      options,
                      correct:
                        challenge.correct === option ? event.target.value : challenge.correct,
                    });
                  }}
                />
                {challenge.options.length > 2 && (
                  <button
                    type="button"
                    className="made__remove"
                    aria-label={copy.removeOption}
                    onClick={() => {
                      onChange({
                        options: challenge.options.filter((_, at) => at !== index),
                        correct: challenge.correct === option ? null : challenge.correct,
                      });
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
          {challenge.options.length < 6 && (
            <button
              type="button"
              className="button button--ghost button--small made__add"
              onClick={() => {
                onChange({ options: [...challenge.options, ''] });
              }}
            >
              {copy.addOption}
            </button>
          )}
        </div>
      )}
      {challenge.kind === 'guess' && (
        <label className="field">
          {copy.answer}
          <input
            value={challenge.answer}
            maxLength={120}
            placeholder={copy.answerPlaceholder}
            onChange={(event) => {
              onChange({ answer: event.target.value });
            }}
          />
        </label>
      )}
      <p className="made__hint">{copy.revealNote}</p>
    </div>
  );
}
