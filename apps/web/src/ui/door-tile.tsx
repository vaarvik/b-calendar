import type { RecipientDoorDto } from '@b-calendar/contracts';
import type { RecipientCopy } from '../shared/shared.model';

interface DoorTileProps {
  readonly door: RecipientDoorDto;
  /** The door is opening right now. */
  readonly opening: boolean;
  /** She tapped a locked door: shake it. */
  readonly shaking: boolean;
  readonly when: string;
  readonly copy: RecipientCopy;
  readonly onTap: () => void;
  /** Admin preview only: a secret door she cannot see yet. */
  readonly secret?: boolean;
  /** A locked door this member makes: what to say on it, e.g. "Your door: make it". */
  readonly mine?: string | null;
  /** Their door is still empty: it calls for them. */
  readonly mineEmpty?: boolean;
}

/**
 * One hatch: closed with its number, glowing when ready, open once opened. A featured hatch is a
 * wide wrapped present whose lid flies off; the others swing open like a door.
 */
export function DoorTile({
  door,
  opening,
  shaking,
  when,
  copy,
  onTap,
  secret = false,
  mine = null,
  mineEmpty = false,
}: DoorTileProps) {
  const inside = door.state === 'opened' ? door.content : null;
  const locked = door.state === 'locked';
  // A locked door is about when it opens: the day big, the number small in the corner.
  const opensAt = new Date(door.opensAt);
  const weekday = new Intl.DateTimeFormat(copy.intlLocale, { weekday: 'long' }).format(opensAt);
  const day = new Intl.DateTimeFormat(copy.intlLocale, { day: 'numeric', month: 'short' }).format(
    opensAt,
  );
  const classes = [
    'door',
    `door--${door.state}`,
    door.featured ? 'door--featured' : '',
    opening ? 'door--opening' : '',
    door.state === 'opened' || opening ? 'door--open' : '',
    shaking ? 'shake' : '',
    secret ? 'door--secret' : '',
    mine !== null ? 'door--mine' : '',
    mine !== null && mineEmpty ? 'door--mine-empty' : '',
  ].filter((name) => name !== '');
  return (
    <button
      className={classes.join(' ')}
      onClick={onTap}
      aria-label={`${copy.door(door.number)}, ${mine ?? (locked ? copy.opensAt(when) : copy.open)}`}
    >
      <span className="door__inside">
        {inside?.imageUrl != null ? (
          <span className="door__photo">
            <img src={inside.imageUrl} alt="" loading="lazy" />
          </span>
        ) : (
          <span className="door__glyph">
            {door.featured ? '🎉' : inside?.link != null ? '♫' : '✦'}
          </span>
        )}
        {inside !== null && <span className="door__caption">{inside.title}</span>}
        {inside?.maker?.name != null && (
          <span className="door__maker">{copy.madeBy(inside.maker.name)}</span>
        )}
      </span>
      {secret && <span className="door__secret">Hemmelig – ingen ser den ennå</span>}
      <span className="door__panel">
        {door.featured && (
          <>
            <span className="door__ribbon door__ribbon--vertical" aria-hidden="true" />
            <span className="door__ribbon door__ribbon--horizontal" aria-hidden="true" />
            <span className="door__bow" aria-hidden="true">
              🎀
            </span>
            <span className="door__sparkle door__sparkle--1" aria-hidden="true">
              ✦
            </span>
            <span className="door__sparkle door__sparkle--2" aria-hidden="true">
              ✧
            </span>
            <span className="door__sparkle door__sparkle--3" aria-hidden="true">
              ✦
            </span>
          </>
        )}
        {locked ? (
          <>
            <span className="door__number door__number--small">{door.number}</span>
            <span className="door__weekday">{weekday}</span>
            <span className="door__day">{day}</span>
          </>
        ) : (
          <span className="door__number">{door.number}</span>
        )}
        {door.state === 'ready' && <span className="door__cta">{copy.open}</span>}
        {locked && mine === null && (
          <span className="door__lock" aria-hidden="true">
            🔒
          </span>
        )}
        {mine !== null && <span className="door__mine">{mine}</span>}
      </span>
    </button>
  );
}
