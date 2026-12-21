import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { OpenDoorContentDto } from '@b-calendar/contracts';
import type { RecipientCopy } from '../shared/shared.model';
import { Confetti } from './confetti';
import { DoorContent } from './door-content';

interface DoorSheetProps {
  readonly number: number;
  readonly content: OpenDoorContentDto;
  readonly now: number;
  readonly copy: RecipientCopy;
  readonly onClose: () => void;
  /** Shown under the content, e.g. the comments. */
  readonly children?: ReactNode;
  /** A friend door not opened on this device before: the giver's post comes first. */
  readonly giverFirst?: boolean;
  /** The giver's post was shown: from now on the friend's door comes first. */
  readonly onGiverSeen?: () => void;
  /** This member makes the door and has not yet: a box that sends them to make it. */
  readonly onMake?: (() => void) | null;
}

/**
 * A door's content over the calendar. A friend door the friend has made shows the giver's post
 * first the first time, with a button over to the friend's; after that the friend's comes first,
 * with a way back.
 */
export function DoorSheet({
  number,
  content,
  now,
  copy,
  onClose,
  children,
  giverFirst = false,
  onGiverSeen,
  onMake = null,
}: DoorSheetProps) {
  const { giverPost } = content;
  const [onGiver, setOnGiver] = useState(giverFirst && giverPost !== null);
  useEffect(() => {
    if (onGiver) {
      onGiverSeen?.();
    }
  }, [onGiver, onGiverSeen]);
  const shown: OpenDoorContentDto =
    onGiver && giverPost !== null
      ? {
          ...content,
          title: giverPost.title,
          message: giverPost.message,
          imageUrl: giverPost.imageUrl,
          secondImageUrl: null,
          videoUrl: null,
          audioUrl: null,
          audioTitle: null,
          link: null,
          countdown: null,
          activity: null,
          maker: null,
        }
      : content;
  const panel = useRef<HTMLDivElement>(null);
  const below = useRef<HTMLDivElement>(null);
  // Whether what comes under the content (the comments) is on screen; until then a hint shows
  // that there is more, so nobody takes a tall photo for the end of the door.
  const [belowSeen, setBelowSeen] = useState(true);

  useEffect(() => {
    const target = below.current;
    if (target === null || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setBelowSeen(entry?.isIntersecting ?? true);
      },
      { root: panel.current, rootMargin: '0px 0px -40px 0px' },
    );
    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [onGiver]);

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
    <div className="sheet" role="dialog" aria-modal="true" aria-label={copy.door(number)}>
      <button className="sheet__backdrop" aria-label={copy.close} onClick={onClose} />
      <div className="sheet__panel" ref={panel}>
        <div className="sheet__header">
          <span className="sheet__number">{copy.door(number)}</span>
          <button className="sheet__close" onClick={onClose} aria-label={copy.close}>
            ✕
          </button>
        </div>
        {onMake !== null && (
          <div className="made__banner made__banner--empty door-sheet__make">
            <div className="made__text">
              <span className="made__task">{copy.made.task}</span>
              <strong>{copy.makeThis}</strong>
              <span>{copy.makeThisWhat}</span>
            </div>
            <button type="button" className="button" onClick={onMake}>
              {copy.made.start}
            </button>
          </div>
        )}
        <DoorContent content={shown} now={now} copy={copy} />
        {onGiver && giverPost !== null && (
          <button
            type="button"
            className="button door-sheet__switch"
            onClick={() => {
              setOnGiver(false);
              panel.current?.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            {copy.seeFriendDoor(content.maker?.name ?? null)}
          </button>
        )}
        {!onGiver && giverPost !== null && (
          <button
            type="button"
            className="door-sheet__back"
            onClick={() => {
              setOnGiver(true);
              panel.current?.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            {copy.seeGiverPost}
          </button>
        )}
        {!onGiver && children !== undefined && (
          <>
            <div ref={below}>{children}</div>
            {!belowSeen && (
              <button
                className="sheet__more"
                onClick={() => {
                  below.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                {copy.comments} ↓
              </button>
            )}
          </>
        )}
      </div>
      {content.confetti && <Confetti />}
    </div>
  );
}
