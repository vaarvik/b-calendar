import { useState } from 'react';
import type { DoorActivitySettings, DoorId } from '@b-calendar/contracts';
import { minutesOf } from './kind-picker';
import { ADMIN_CAMERA_COPY, PhotoPicker } from './photo-picker';

/** Kahoot's answer colours and shapes, in turn. */
const BLOCKS = [
  { color: '#e21b3c', shape: '▲' },
  { color: '#1368ce', shape: '◆' },
  { color: '#d89e00', shape: '●' },
  { color: '#26890c', shape: '■' },
] as const;

function block(index: number) {
  return BLOCKS[index % BLOCKS.length] ?? BLOCKS[0];
}

/** Minutes after midnight to `HH:MM`. */
function clock(total: number): string {
  const day = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(day / 60)).padStart(2, '0')}:${String(day % 60).padStart(2, '0')}`;
}

type Activity = DoorActivitySettings['activity'];

/** Sizes a textarea to its text, as it shows on the door. */
function grow(element: HTMLTextAreaElement | null): void {
  if (element !== null) {
    element.style.height = 'auto';
    element.style.height = `${String(element.scrollHeight)}px`;
  }
}

interface ActivityStageProps {
  readonly value: DoorActivitySettings;
  readonly onChange: (value: DoorActivitySettings) => void;
  /** Uploads the riddle photo; its `/media/…` URL. */
  readonly onUpload: (file: File) => Promise<string>;
  /** The members' names: the options when the options are the people. */
  readonly memberNames: readonly string[];
  /** A sound door: a clip to guess from goes on it. */
  readonly wantsSound: boolean;
}

/**
 * The activity as it shows on the door, written in place: the question, the answers as coloured
 * blocks, the right answer ticked.
 */
export function ActivityStage({
  value,
  onChange,
  onUpload,
  memberNames,
  wantsSound,
}: ActivityStageProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadingSound, setUploadingSound] = useState(false);
  const { activity } = value;
  const set = (patch: Partial<Activity>) => {
    onChange({ ...value, activity: { ...activity, ...patch } as Activity });
  };
  const meetup = activity.kind === 'choice' ? activity.meetup : null;
  const riddle =
    (activity.kind === 'choice' && meetup === null) || (activity.kind === 'guess' && !wantsSound);

  return (
    <div className="activity studio-activity">
      {activity.kind === 'pair' ? (
        <p className="activity__prompt studio-activity__pair">
          <input
            className="studio__inline"
            value={activity.prompt}
            maxLength={300}
            placeholder="Skriv noe fint til"
            onChange={(e) => {
              set({ prompt: e.target.value });
            }}
          />
          <strong className="activity__to">{memberNames[0] ?? 'Ida'}</strong>
        </p>
      ) : (
        <textarea
          className="activity__prompt studio__inline studio__message"
          value={activity.prompt}
          maxLength={300}
          rows={1}
          ref={grow}
          placeholder={
            activity.kind === 'photo' ? 'Vis hva du gjør akkurat nå' : 'Skriv spørsmålet …'
          }
          onChange={(e) => {
            // A question is one line: Enter does not break it.
            set({ prompt: e.target.value.replace(/\n/g, ' ') });
            grow(e.target);
          }}
        />
      )}

      {wantsSound &&
        (value.sound === null ? (
          <label className={`studio-activity__add${uploadingSound ? ' button--busy' : ''}`}>
            {uploadingSound ? 'Laster opp …' : '+ Lydklipp å gjette (sang, video, stemme)'}
            <input
              type="file"
              accept="audio/*,video/*,.m4a,.mp3,.aac,.mov,.mp4"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file === undefined) {
                  return;
                }
                setUploadingSound(true);
                onUpload(file)
                  .then((url) => {
                    onChange({ ...value, sound: { url } });
                  })
                  .catch(() => undefined)
                  .finally(() => {
                    setUploadingSound(false);
                  });
              }}
            />
          </label>
        ) : (
          <div className="studio-activity__sound">
            <audio src={value.sound.url} controls preload="metadata" />
            <button
              type="button"
              className="studio__remove"
              aria-label="Fjern lydklippet"
              onClick={() => {
                onChange({ ...value, sound: null });
              }}
            >
              ✕
            </button>
            <p className="studio-activity__hint">
              Spilles 1 sekund først, så 2, 4, 8 … og hele klippet når svarene vises.
            </p>
          </div>
        ))}

      {meetup !== null && (
        <div className="studio-answer">
          <label className="studio-answer__row">
            <span>Hva skjer</span>
            <input
              className="studio__inline"
              value={meetup.what}
              maxLength={120}
              placeholder="FaceTime med alle"
              onChange={(e) => {
                set({ meetup: { ...meetup, what: e.target.value } });
              }}
            />
          </label>
          <label className="studio-answer__row studio-answer__row--small">
            <span>Lenke (valgfritt)</span>
            <input
              className="studio__inline"
              value={meetup.link ?? ''}
              placeholder="https://facetime.apple.com/join…"
              onChange={(e) => {
                set({ meetup: { ...meetup, link: e.target.value === '' ? null : e.target.value } });
              }}
            />
          </label>
        </div>
      )}

      {riddle &&
        (value.image === null ? (
          <div className="studio-activity__adds">
            <PhotoPicker
              copy={ADMIN_CAMERA_COPY}
              buttonClass="studio-activity__add"
              facing="environment"
              cameraLabel="+ Kamera"
              uploadLabel={uploading ? 'Laster opp …' : '+ Bilde å gjette fra'}
              disabled={uploading}
              onPick={(file) => {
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
          </div>
        ) : (
          <figure className="studio-activity__riddle">
            <img
              className={`studio-activity__riddle-image studio-activity__riddle-image--${value.image.effect}`}
              src={value.image.url}
              alt=""
            />
            <div className="studio-activity__riddle-tools">
              {(['blur', 'zoom', 'none'] as const).map((effect) => (
                <button
                  key={effect}
                  type="button"
                  className={`chip${value.image?.effect === effect ? ' chip--on' : ''}`}
                  onClick={() => {
                    if (value.image !== null) {
                      onChange({ ...value, image: { ...value.image, effect } });
                    }
                  }}
                >
                  {effect === 'blur' ? 'Uskarpt' : effect === 'zoom' ? 'Zoomet' : 'Vanlig'}
                </button>
              ))}
              <button
                type="button"
                className="studio__remove"
                aria-label="Fjern bildet"
                onClick={() => {
                  onChange({ ...value, image: null });
                }}
              >
                ✕
              </button>
            </div>
          </figure>
        ))}

      {activity.kind === 'choice' && (
        <>
          <div className="studio-blocks">
            {(activity.optionsFromMembers
              ? memberNames.length === 0
                ? ['Personene i kalenderen']
                : memberNames
              : activity.options
            ).map((option, index) => {
              const right =
                activity.scoring === 'correct' && option !== '' && activity.correct === option;
              return (
                <div
                  key={activity.optionsFromMembers ? option : index}
                  className={`studio-block${right ? ' studio-block--right' : ''}`}
                  style={{ '--block': block(index).color } as React.CSSProperties}
                >
                  <span className="studio-block__shape" aria-hidden="true">
                    {block(index).shape}
                  </span>
                  {activity.optionsFromMembers ? (
                    <span className="studio-block__text">{option}</span>
                  ) : (
                    <input
                      className="studio-block__text"
                      type={meetup === null ? 'text' : 'time'}
                      value={option}
                      maxLength={80}
                      placeholder={`Svar ${String(index + 1)}`}
                      onChange={(e) => {
                        const next = e.target.value;
                        set({
                          options: activity.options.map((other, at) =>
                            at === index ? next : other,
                          ),
                          ...(activity.correct === option && option !== ''
                            ? { correct: next }
                            : {}),
                        });
                      }}
                    />
                  )}
                  {activity.scoring === 'correct' && (
                    <button
                      type="button"
                      className="studio-block__tick"
                      aria-label="Riktig svar"
                      aria-pressed={right}
                      onClick={() => {
                        set({ correct: option === '' ? null : option });
                      }}
                    >
                      ✓
                    </button>
                  )}
                  {!activity.optionsFromMembers && activity.options.length > 2 && (
                    <button
                      type="button"
                      className="studio-block__remove"
                      aria-label="Fjern svaret"
                      onClick={() => {
                        set({ options: activity.options.filter((_, at) => at !== index) });
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
            {!activity.optionsFromMembers && activity.options.length < 8 && (
              <button
                type="button"
                className="studio-block studio-block--add"
                onClick={() => {
                  set({ options: [...activity.options, ''] });
                }}
              >
                {meetup === null ? '+ Svar' : '+ Tidspunkt'}
              </button>
            )}
          </div>
          {meetup === null && (
            <button
              type="button"
              className="studio-activity__switch"
              onClick={() => {
                set({ optionsFromMembers: !activity.optionsFromMembers, correct: null });
              }}
            >
              {activity.optionsFromMembers ? 'Skriv egne svar i stedet' : 'Bruk personene som svar'}
            </button>
          )}
          {activity.scoring === 'correct' && activity.correct === null && (
            <p className="studio-activity__hint">Trykk ✓ på det riktige svaret.</p>
          )}
        </>
      )}

      {activity.kind === 'guess' && (
        <div className="studio-answer">
          <label className="studio-answer__row">
            <span>Riktig svar</span>
            <input
              className="studio__inline"
              value={activity.answer}
              maxLength={120}
              placeholder="Alene hjemme"
              onChange={(e) => {
                set({ answer: e.target.value });
              }}
            />
          </label>
          <label className="studio-answer__row studio-answer__row--small">
            <span>Godtar også</span>
            <input
              className="studio__inline"
              value={activity.alsoAccepted.join(', ')}
              placeholder="home alone, alene hjemme 1"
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
        </div>
      )}

      {activity.kind === 'photo' && (
        <div className="studio-camera" aria-hidden="true">
          <span>Alle tar bildet sitt her</span>
        </div>
      )}

      {activity.kind === 'telephone' &&
        (activity.previousDoorId === null ? (
          <label className="studio-answer__row">
            <span>Hemmelige ord, ett per linje</span>
            <textarea
              className="studio__inline"
              value={activity.words.join('\n')}
              rows={4}
              placeholder={'Snømann\nJuletre\nPepperkake'}
              onChange={(e) => {
                set({ words: e.target.value.split('\n') });
              }}
            />
          </label>
        ) : (
          <div className="studio-camera" aria-hidden="true">
            <span>Alle gjetter bildet fra personen før seg</span>
          </div>
        ))}
    </div>
  );
}

interface ActivityExtrasProps {
  readonly value: DoorActivitySettings;
  readonly onChange: (value: DoorActivitySettings) => void;
  /** When the door opens, `HH:MM`: the reveal is set as a time of day after it. */
  readonly openTime: string;
  readonly groups: readonly string[];
  /** The calendar's other telephone doors, for "continues from". */
  readonly telephoneDoors: readonly { readonly id: string; readonly number: number }[];
}

/** The few settings an activity has beside the door: when answers come out, and the like. */
export function ActivityExtras({
  value,
  onChange,
  openTime,
  groups,
  telephoneDoors,
}: ActivityExtrasProps) {
  const { activity } = value;
  const set = (patch: Partial<Activity>) => {
    onChange({ ...value, activity: { ...activity, ...patch } as Activity });
  };
  const revealAfter = value.revealAfterMinutes;
  const nextDay = minutesOf(openTime) + revealAfter >= 1440;
  const santa = activity.kind === 'pair' && activity.anonymous && activity.public;

  return (
    <>
      <label className="studio-setting">
        <span>Svarene vises kl.</span>
        <input
          type="time"
          value={clock(minutesOf(openTime) + revealAfter)}
          onChange={(e) => {
            if (e.target.value !== '') {
              onChange({
                ...value,
                revealAfterMinutes: (minutesOf(e.target.value) - minutesOf(openTime) + 1440) % 1440,
              });
            }
          }}
        />
        <small>{revealAfter === 0 ? 'Med en gang' : nextDay ? 'Dagen etter' : 'Samme dag'}</small>
      </label>

      {activity.kind === 'choice' && activity.answerGroup !== null && (
        <>
          <label className="studio-setting">
            <span>Disse svarer</span>
            <GroupSelect
              value={activity.answerGroup}
              groups={groups}
              onChange={(group) => {
                set({ answerGroup: group });
              }}
            />
          </label>
          <label className="studio-setting">
            <span>Disse gjetter</span>
            <GroupSelect
              value={activity.guessGroup ?? ''}
              groups={groups}
              onChange={(group) => {
                set({ guessGroup: group });
              }}
            />
          </label>
        </>
      )}

      {activity.kind === 'photo' && (
        <label className="studio-setting">
          <span>I tide innen</span>
          <input
            type="number"
            min={1}
            max={1440}
            value={activity.onTimeMinutes}
            onChange={(e) => {
              set({ onTimeMinutes: Math.max(1, Number(e.target.value) || 1) });
            }}
          />
          <small>minutter</small>
        </label>
      )}

      {activity.kind === 'pair' && !santa && (
        <>
          <label className="toggle">
            <input
              type="checkbox"
              checked={activity.anonymous}
              onChange={(e) => {
                set({ anonymous: e.target.checked });
              }}
            />
            <span>Hemmelig avsender</span>
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={activity.public}
              onChange={(e) => {
                set({ public: e.target.checked });
              }}
            />
            <span>Alle ser alle meldingene til slutt</span>
          </label>
        </>
      )}

      {activity.kind === 'telephone' && (
        <label className="studio-setting">
          <span>Fortsetter fra</span>
          <select
            value={activity.previousDoorId ?? ''}
            onChange={(e) => {
              set({ previousDoorId: e.target.value === '' ? null : (e.target.value as DoorId) });
            }}
          >
            <option value="">Første luke</option>
            {telephoneDoors.map((door) => (
              <option key={door.id} value={door.id}>
                Luke {door.number}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

/** One of the calendar's groups; empty until the giver picks, so a team vote is never guessed. */
function GroupSelect({
  value,
  groups,
  onChange,
}: {
  readonly value: string;
  readonly groups: readonly string[];
  readonly onChange: (group: string) => void;
}) {
  const known = groups.some((group) => group.trim().toLowerCase() === value.trim().toLowerCase());
  return (
    <select
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
    >
      <option value="">Velg gruppe</option>
      {value !== '' && !known && <option value={value}>{value} (ingen er i den)</option>}
      {groups.map((group) => (
        <option key={group} value={group}>
          {group}
        </option>
      ))}
    </select>
  );
}
