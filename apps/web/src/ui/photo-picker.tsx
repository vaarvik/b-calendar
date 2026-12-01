import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { CameraCopy } from '../shared/shared.model';

export const ADMIN_CAMERA_COPY: CameraCopy = {
  camera: 'Kamera',
  upload: 'Last opp',
  shoot: 'Ta bilde',
  flip: 'Snu kameraet',
  close: 'Lukk',
  cameraBlocked: 'Fikk ikke tilgang til kameraet. Last opp et bilde i stedet.',
};

interface PhotoPickerProps {
  readonly copy: CameraCopy;
  readonly onPick: (photo: File) => void;
  readonly disabled?: boolean;
  /** Shown on the camera button instead of `copy.camera`, e.g. "Ta bilde nå". */
  readonly cameraLabel?: string;
  /** Which camera opens first: the selfie one, or the one on the back. */
  readonly facing?: 'user' | 'environment';
  /** `primary` for the main thing to do, `small` beside other small buttons. */
  readonly look?: 'primary' | 'small';
  /** What the upload accepts; photos by default. */
  readonly accept?: string;
  /** Shown on the upload button instead of `copy.upload`. */
  readonly uploadLabel?: string;
  /** Extra class on both buttons, to fit in where they sit. */
  readonly buttonClass?: string;
}

/**
 * Two ways to a photo: the camera right here (the Mac's, or the phone's front and back), or a
 * file from the device. Either way the photo comes out as a `File`.
 */
export function PhotoPicker({
  copy,
  onPick,
  disabled = false,
  cameraLabel,
  facing = 'user',
  look = 'small',
  accept = 'image/*,.heic,.heif',
  uploadLabel,
  buttonClass,
}: PhotoPickerProps) {
  const [open, setOpen] = useState(false);
  // Older browsers and plain http have no camera access: only the upload then.
  const canFilm = 'mediaDevices' in navigator;
  const size = buttonClass === undefined ? (look === 'small' ? ' button--small' : '') : '';
  const base = (ghost: boolean) => buttonClass ?? `button${ghost ? ' button--ghost' : ''}${size}`;
  return (
    <span className="photo-picker">
      {canFilm && (
        <button
          type="button"
          className={base(look === 'small')}
          disabled={disabled}
          onClick={() => {
            setOpen(true);
          }}
        >
          {cameraLabel ?? copy.camera}
        </button>
      )}
      <label className={`${base(true)}${disabled ? ' button--busy' : ''}`} aria-disabled={disabled}>
        {uploadLabel ?? copy.upload}
        <input
          type="file"
          accept={accept}
          hidden
          disabled={disabled}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file !== undefined) {
              onPick(file);
            }
          }}
        />
      </label>
      {open && (
        <CameraSheet
          copy={copy}
          facing={facing}
          onClose={() => {
            setOpen(false);
          }}
          onShot={(photo) => {
            setOpen(false);
            onPick(photo);
          }}
        />
      )}
    </span>
  );
}

/** A live camera over the page: a shutter, a flip between front and back, and a way out. */
function CameraSheet({
  copy,
  facing,
  onClose,
  onShot,
}: {
  readonly copy: CameraCopy;
  readonly facing: 'user' | 'environment';
  readonly onClose: () => void;
  readonly onShot: (photo: File) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [side, setSide] = useState(facing);
  const [blocked, setBlocked] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let gone = false;
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: side, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      })
      .then(
        (opened) => {
          if (gone) {
            opened.getTracks().forEach((track) => {
              track.stop();
            });
            return;
          }
          stream = opened;
          const element = video.current;
          if (element !== null) {
            element.srcObject = opened;
            void element.play().then(() => {
              setReady(true);
            });
          }
        },
        () => {
          setBlocked(true);
        },
      );
    return () => {
      gone = true;
      stream?.getTracks().forEach((track) => {
        track.stop();
      });
    };
  }, [side]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const shoot = () => {
    const element = video.current;
    if (element === null || element.videoWidth === 0) {
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = element.videoWidth;
    canvas.height = element.videoHeight;
    const context = canvas.getContext('2d');
    if (context === null) {
      return;
    }
    // The selfie camera shows a mirror; the photo is kept the way it is shown.
    if (side === 'user') {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(element, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob !== null) {
          onShot(new File([blob], `kamera-${String(Date.now())}.jpg`, { type: 'image/jpeg' }));
        }
      },
      'image/jpeg',
      0.9,
    );
  };

  return createPortal(
    <div className="camera" role="dialog" aria-modal="true" aria-label={copy.camera}>
      {blocked ? (
        <p className="camera__blocked">{copy.cameraBlocked}</p>
      ) : (
        <video
          ref={video}
          className={`camera__video${side === 'user' ? ' camera__video--mirror' : ''}`}
          playsInline
          muted
        />
      )}
      <div className="camera__bar">
        <button type="button" className="camera__side" onClick={onClose}>
          {copy.close}
        </button>
        <button
          type="button"
          className="camera__shutter"
          aria-label={copy.shoot}
          disabled={!ready || blocked}
          onClick={shoot}
        />
        <button
          type="button"
          className="camera__side"
          disabled={blocked}
          onClick={() => {
            setReady(false);
            setSide((current) => (current === 'user' ? 'environment' : 'user'));
          }}
        >
          {copy.flip}
        </button>
      </div>
    </div>,
    document.body,
  );
}
