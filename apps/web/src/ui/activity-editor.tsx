import { useState } from 'react';
import type { DoorActivitySettings, DoorId } from '@b-calendar/contracts';

/** What she picks first: no activity, or one of the kinds. */
type Choice =
  'none' | 'poll' | 'herd' | 'quiz' | 'team' | 'pair' | 'santa' | 'photo' | 'guess' | 'telephone';

const KINDS: readonly { readonly value: Choice; readonly label: string; readonly hint: string }[] =
  [
    { value: 'none', label: 'Ingen', hint: '' },
    {
      value: 'poll',
      label: '🗳️ Avstemning',
      hint: 'Alle stemmer. Resultatet vises når svarene avsløres.',
    },
    {
      value: 'herd',
      label: '🐑 Følg flokken',
      hint: 'Hot or not / Would you rather: du får poeng hvis du velger det de fleste velger.',
    },
    {
      value: 'quiz',
      label: '❓ Gjett riktig',
      hint: 'Ett svar er riktig: hvem sa det, hvem er på bildet, to sannheter og en løgn …',
    },
    {
      value: 'team',
      label: '👯 Lag mot lag',
      hint: 'Én gruppe svarer, den andre gjetter hva de svarte. Sett grupper under Personer.',
    },
    {
      value: 'guess',
      label: '🔍 Gjett ordet',
      hint: 'Alle skriver svaret sitt: emoji-gåte, uskarpt bilde, zoomet inn … Små skrivefeil i store/små bokstaver og aksenter teller ikke.',
    },
    {
      value: 'telephone',
      label: '📞 Bildetelefon',
      hint: 'Over flere luker: alle får et hemmelig ord og tar bilde av det, neste luke gjetter de ordet fra bildet til personen før seg, så bilde av gjettet … Den siste luken viser hele kjedene.',
    },
    {
      value: 'photo',
      label: '📸 BeReal',
      hint: 'Alle tar et bilde når luken åpner (bruk 🎲 tilfeldig tid). Bildene vises samtidig ved avsløringen.',
    },
    {
      value: 'santa',
      label: '🎅 Hemmelig nisse',
      hint: 'Appen trekker hvem som er nisse for hvem. Hilsenen (tekst, bilde eller GIF) kommer frem med en gang, fra «noen 🤫». Ved avsløringen ser alle hvem som var hvem sin nisse.',
    },
    {
      value: 'pair',
      label: '💌 To og to',
      hint: 'Alle får én person å skrive til, f.eks. «skriv noe fint til …». Kommer frem med en gang.',
    },
  ];

function choiceOf(settings: DoorActivitySettings | null): Choice {
  if (settings === null) {
    return 'none';
  }
  const { activity } = settings;
  if (activity.kind === 'pair') {
    return activity.anonymous && activity.public ? 'santa' : 'pair';
  }
  if (activity.kind === 'photo' || activity.kind === 'guess' || activity.kind === 'telephone') {
    return activity.kind;
  }
  if (activity.answerGroup !== null) {
    return 'team';
  }
  return activity.scoring === 'majority'
    ? 'herd'
    : activity.scoring === 'correct'
      ? 'quiz'
      : 'poll';
}

/** `HH:MM` to minutes after midnight. */
function minutes(time: string): number {
  const [hours = 0, mins = 0] = time.split(':').map(Number);
  return hours * 60 + mins;
}

/** Minutes after midnight to `HH:MM`. */
function clock(total: number): string {
  const day = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(day / 60)).padStart(2, '0')}:${String(day % 60).padStart(2, '0')}`;
}

interface ActivityEditorProps {
  readonly value: DoorActivitySettings | null;
  readonly onChange: (value: DoorActivitySettings | null) => void;
  /** When the door opens, `HH:MM`: the reveal is set as a time of day after it. */
  readonly openTime: string;
  /** The groups the members are in, to pick from. */
  readonly groups: readonly string[];
  /** Uploads the riddle photo; its `/media/…` URL. */
  readonly onUpload: (file: File) => Promise<string>;
  /** The calendar's other telephone doors, for "continues from". */
  readonly telephoneDoors: readonly { readonly id: string; readonly number: number }[];
}

/** The activity behind a door: what kind, the question, the options and when answers come out. */
export function ActivityEditor({
  value,
  onChange,
  openTime,
  groups,
  onUpload,
  telephoneDoors,
}: ActivityEditorProps) {
  const [uploading, setUploading] = useState(false);
  const choice = choiceOf(value);
  const revealAfter = value?.revealAfterMinutes ?? 12 * 60;
  const revealTime = clock(minutes(openTime) + revealAfter);
  const nextDay = minutes(openTime) + revealAfter >= 1440;

  const pick = (next: Choice) => {
    if (next === 'none') {
      onChange(null);
      return;
    }
    const prompt = value?.activity.prompt ?? '';
    const options = value?.activity.kind === 'choice' ? value.activity.options : ['', ''];
    const reveal = value?.revealAfterMinutes ?? Math.max(0, minutes('20:00') - minutes(openTime));
    onChange({
      revealAfterMinutes: reveal,
      image: value?.image ?? null,
      activity:
        next === 'santa'
          ? {
              kind: 'pair',
              prompt: prompt === '' ? 'Du er hemmelig nisse for' : prompt,
              anonymous: true,
              public: true,
            }
          : next === 'pair'
            ? { kind: 'pair', prompt, anonymous: false, public: false }
            : next === 'photo'
              ? { kind: 'photo', prompt, onTimeMinutes: 10 }
              : next === 'guess'
                ? { kind: 'guess', prompt, answer: '', alsoAccepted: [] }
                : next === 'telephone'
                  ? {
                      kind: 'telephone',
                      prompt: prompt === '' ? 'Bildetelefon 📞' : prompt,
                      words: [],
                      previousDoorId: (telephoneDoors.at(-1)?.id ?? null) as DoorId | null,
                    }
                  : {
                      kind: 'choice',
                      prompt,
                      options,
                      optionsFromMembers:
                        value?.activity.kind === 'choice'
                          ? value.activity.optionsFromMembers
                          : false,
                      scoring:
                        next === 'herd' || next === 'team'
                          ? 'majority'
                          : next === 'quiz'
                            ? 'correct'
                            : 'none',
                      correct: value?.activity.kind === 'choice' ? value.activity.correct : null,
                      answerGroup:
                        next === 'team'
                          ? ((value?.activity.kind === 'choice'
                              ? value.activity.answerGroup
                              : null) ??
                            groups[0] ??
                            'Jenter')
                          : null,
                      guessGroup:
                        next === 'team'
                          ? ((value?.activity.kind === 'choice'
                              ? value.activity.guessGroup
                              : null) ??
                            groups[1] ??
                            'Gutter')
                          : null,
                    },
    });
  };

  if (value === null) {
    return (
      <div className="activity-editor">
        <div className="activity-editor__kinds" role="radiogroup" aria-label="Aktivitet">
          {KINDS.map((kind) => (
            <button
              key={kind.value}
              type="button"
              role="radio"
              aria-checked={choice === kind.value}
              className={`chip${choice === kind.value ? ' chip--on' : ''}`}
              onClick={() => {
                pick(kind.value);
              }}
            >
              {kind.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const { activity } = value;
  const set = (patch: Partial<typeof activity>) => {
    onChange({ ...value, activity: { ...activity, ...patch } as typeof activity });
  };

  return (
    <div className="activity-editor">
      <div className="activity-editor__kinds" role="radiogroup" aria-label="Aktivitet">
        {KINDS.map((kind) => (
          <button
            key={kind.value}
            type="button"
            role="radio"
            aria-checked={choice === kind.value}
            className={`chip${choice === kind.value ? ' chip--on' : ''}`}
            onClick={() => {
              pick(kind.value);
            }}
          >
            {kind.label}
          </button>
        ))}
      </div>
      <p className="admin__muted">{KINDS.find((kind) => kind.value === choice)?.hint}</p>

      <label className="field">
        {activity.kind === 'pair' ? 'Oppgaven (navnet kommer etter)' : 'Spørsmålet'}
        <input
          value={activity.prompt}
          maxLength={300}
          placeholder={
            activity.kind === 'pair'
              ? 'Skriv noe fint til'
              : activity.kind === 'photo'
                ? 'Vis hva du spiser akkurat nå 📸'
                : 'Ananas på pizza: 🔥 eller 🧊?'
          }
          onChange={(e) => {
            set({ prompt: e.target.value });
          }}
        />
      </label>

      {activity.kind === 'choice' && (
        <>
          <label className="toggle">
            <input
              type="checkbox"
              checked={activity.optionsFromMembers}
              onChange={(e) => {
                set({ optionsFromMembers: e.target.checked });
              }}
            />
            <span>👥 Alternativene er personene i kalenderen</span>
          </label>
          {!activity.optionsFromMembers && (
            <div className="activity-editor__options">
              {activity.options.map((option, index) => (
                <div className="activity-editor__option" key={index}>
                  <input
                    value={option}
                    maxLength={80}
                    placeholder={`Alternativ ${String(index + 1)}`}
                    onChange={(e) => {
                      set({
                        options: activity.options.map((other, at) =>
                          at === index ? e.target.value : other,
                        ),
                      });
                    }}
                  />
                  {activity.options.length > 2 && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      aria-label="Fjern alternativet"
                      onClick={() => {
                        set({ options: activity.options.filter((_, at) => at !== index) });
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              {activity.options.length < 8 && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => {
                    set({ options: [...activity.options, ''] });
                  }}
                >
                  + Alternativ
                </button>
              )}
            </div>
          )}
          {choice === 'quiz' && (
            <label className="field">
              Riktig svar
              <select
                value={activity.correct ?? ''}
                onChange={(e) => {
                  set({ correct: e.target.value === '' ? null : e.target.value });
                }}
              >
                <option value="">Velg …</option>
                {(activity.optionsFromMembers ? [] : activity.options)
                  .filter((option) => option.trim() !== '')
                  .map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
              </select>
              {activity.optionsFromMembers && (
                <input
                  value={activity.correct ?? ''}
                  placeholder="Navnet på personen"
                  onChange={(e) => {
                    set({ correct: e.target.value === '' ? null : e.target.value });
                  }}
                />
              )}
            </label>
          )}
          {choice === 'team' && (
            <div className="form__grid">
              <label className="field">
                Disse svarer
                <input
                  list="activity-groups"
                  value={activity.answerGroup ?? ''}
                  onChange={(e) => {
                    set({ answerGroup: e.target.value });
                  }}
                />
              </label>
              <label className="field">
                Disse gjetter
                <input
                  list="activity-groups"
                  value={activity.guessGroup ?? ''}
                  onChange={(e) => {
                    set({ guessGroup: e.target.value === '' ? null : e.target.value });
                  }}
                />
              </label>
              <datalist id="activity-groups">
                {groups.map((group) => (
                  <option key={group} value={group} />
                ))}
              </datalist>
            </div>
          )}
        </>
      )}

      {activity.kind === 'guess' && (
        <>
          <label className="field">
            Riktig svar
            <input
              value={activity.answer}
              maxLength={120}
              placeholder="Titanic"
              onChange={(e) => {
                set({ answer: e.target.value });
              }}
            />
          </label>
          <label className="field">
            Godta også (skill med komma)
            <input
              value={activity.alsoAccepted.join(', ')}
              placeholder="titanik, titanic filmen"
              onChange={(e) => {
                set({
                  alsoAccepted: e.target.value
                    .split(',')
                    .map((text) => text.trimStart())
                    .filter((text, index, all) => text !== '' || index === all.length - 1),
                });
              }}
            />
          </label>
        </>
      )}

      {activity.kind === 'telephone' && (
        <>
          <label className="field">
            Fortsetter fra
            <select
              value={activity.previousDoorId ?? ''}
              onChange={(e) => {
                set({
                  previousDoorId: e.target.value === '' ? null : (e.target.value as DoorId),
                });
              }}
            >
              <option value="">Ingen – dette er første luke</option>
              {telephoneDoors.map((door) => (
                <option key={door.id} value={door.id}>
                  Luke {door.number}
                </option>
              ))}
            </select>
          </label>
          {activity.previousDoorId === null && (
            <label className="field">
              Hemmelige ord (ett per linje, deles ut etter tur)
              <textarea
                value={activity.words.join('\n')}
                rows={4}
                placeholder={'Snømann\nJuletre\nPepperkake'}
                onChange={(e) => {
                  set({ words: e.target.value.split('\n') });
                }}
              />
            </label>
          )}
        </>
      )}

      {activity.kind === 'photo' && (
        <label className="field">
          Minutter som teller som «i tide»
          <input
            type="number"
            min={1}
            max={1440}
            value={activity.onTimeMinutes}
            onChange={(e) => {
              set({ onTimeMinutes: Math.max(1, Number(e.target.value) || 1) });
            }}
          />
        </label>
      )}

      {activity.kind === 'pair' && (
        <>
          <label className="toggle">
            <input
              type="checkbox"
              checked={activity.anonymous}
              onChange={(e) => {
                set({ anonymous: e.target.checked });
              }}
            />
            <span>🤫 Hemmelig avsender til avsløringen</span>
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={activity.public}
              onChange={(e) => {
                set({ public: e.target.checked });
              }}
            />
            <span>📣 Alle får se alle meldingene ved avsløringen</span>
          </label>
        </>
      )}

      <div className="field">
        🖼️ Bilde å gjette fra (valgfritt)
        {value.image === null ? (
          <label
            className={`button button--ghost button--small${uploading ? ' button--busy' : ''}`}
          >
            {uploading ? 'Laster opp …' : '+ Legg til bilde'}
            <input
              type="file"
              accept="image/*,.heic,.heif"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file === undefined) {
                  return;
                }
                setUploading(true);
                onUpload(file)
                  .then((url) => {
                    onChange({ ...value, image: { url, effect: 'blur' } });
                  })
                  .catch(() => undefined)
                  .finally(() => {
                    setUploading(false);
                  });
              }}
            />
          </label>
        ) : (
          <div className="activity-editor__image">
            <img src={value.image.url} alt="" />
            <select
              value={value.image.effect}
              onChange={(e) => {
                if (value.image !== null) {
                  onChange({
                    ...value,
                    image: { ...value.image, effect: e.target.value as 'none' | 'blur' | 'zoom' },
                  });
                }
              }}
            >
              <option value="blur">🌫️ Uskarpt, blir skarpere</option>
              <option value="zoom">🔍 Zoomet inn, zoomer ut</option>
              <option value="none">Vanlig</option>
            </select>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => {
                onChange({ ...value, image: null });
              }}
            >
              Fjern
            </button>
          </div>
        )}
        <span className="admin__muted">
          Bildet blir tydeligere og tydeligere frem til svarene avsløres.
        </span>
      </div>

      <label className="field">
        Svarene avsløres kl.
        <input
          type="time"
          value={revealTime}
          onChange={(e) => {
            if (e.target.value === '') {
              return;
            }
            const after = (minutes(e.target.value) - minutes(openTime) + 1440) % 1440;
            onChange({ ...value, revealAfterMinutes: after });
          }}
        />
        <span className="admin__muted">
          {revealAfter === 0
            ? 'Med en gang luken åpner.'
            : `${nextDay ? 'Dagen etter' : 'Samme dag'}, med varsel til alle.`}
        </span>
      </label>
    </div>
  );
}
