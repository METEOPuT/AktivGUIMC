import {
  useRef,
  useState,
  type PointerEvent,
} from 'react';

import type { ImageCrop } from './types';
import { imageSource } from './NewsFeed';

import './NewsCropEditor.css';

const TARGET_RATIO = 16 / 9;
const MAX_ZOOM = 5;

type Corner = 'tl' | 'tr' | 'bl' | 'br';

const corners: Corner[] = [
  'tl',
  'tr',
  'bl',
  'br',
];

interface InteractionState {
  mode: 'move' | 'resize';
  corner?: Corner;
  pointerId: number;
  pointerX: number;
  pointerY: number;
  stageWidth: number;
  stageHeight: number;
  initialCrop: ImageCrop;
}

function clamp(
  value: number,
  min: number,
  max: number,
) {
  return Math.min(max, Math.max(min, value));
}

function defaultCrop(ratio: number): ImageCrop {
  const width = Math.min(
    1,
    TARGET_RATIO / ratio,
  );

  const height = Math.min(
    1,
    ratio / TARGET_RATIO,
  );

  return {
    x: (1 - width) / 2,
    y: (1 - height) / 2,
    width,
    height,
  };
}

export function NewsCropEditor({
  url,
  crop,
  onChange,
}: {
  url: string;
  crop: ImageCrop | null;
  onChange: (crop: ImageCrop | null) => void;
}) {
  const [imageRatio, setImageRatio] = useState(0);

  const [interactionMode, setInteractionMode] =
    useState<'move' | 'resize' | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);

  const interactionRef =
    useRef<InteractionState | null>(null);

  const base = imageRatio
    ? defaultCrop(imageRatio)
    : null;

  const frame = crop ?? base;

  const zoom =
    frame && base
      ? base.width / frame.width
      : 1;

  // Изменение размера рамки ползунком

  const changeZoom = (value: number) => {
    if (!base || !frame) return;

    const width = base.width / value;
    const height = base.height / value;

    const centerX = frame.x + frame.width / 2;
    const centerY = frame.y + frame.height / 2;

    onChange({
      x: clamp(
        centerX - width / 2,
        0,
        1 - width,
      ),

      y: clamp(
        centerY - height / 2,
        0,
        1 - height,
      ),

      width,
      height,
    });
  };

  // Начало перемещения или изменения размера

  const startInteraction = (
    event: PointerEvent<HTMLDivElement>,
    mode: 'move' | 'resize',
    corner?: Corner,
  ) => {
    if (!frame || !stageRef.current) return;

    if (
      event.pointerType === 'mouse' &&
      event.button !== 0
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const bounds =
      stageRef.current.getBoundingClientRect();

    if (!bounds.width || !bounds.height) {
      return;
    }

    interactionRef.current = {
      mode,
      corner,

      pointerId: event.pointerId,
      pointerX: event.clientX,
      pointerY: event.clientY,

      stageWidth: bounds.width,
      stageHeight: bounds.height,

      initialCrop: { ...frame },
    };

    setInteractionMode(mode);

    event.currentTarget.setPointerCapture(
      event.pointerId,
    );
  };

  // Перемещение рамки

  const moveFrame = (
    event: PointerEvent<HTMLDivElement>,
    interaction: InteractionState,
  ) => {
    const initial = interaction.initialCrop;

    const deltaX =
      (event.clientX - interaction.pointerX) /
      interaction.stageWidth;

    const deltaY =
      (event.clientY - interaction.pointerY) /
      interaction.stageHeight;

    onChange({
      x: clamp(
        initial.x + deltaX,
        0,
        Math.max(0, 1 - initial.width),
      ),

      y: clamp(
        initial.y + deltaY,
        0,
        Math.max(0, 1 - initial.height),
      ),

      width: initial.width,
      height: initial.height,
    });
  };

  // Изменение размера за угол с сохранением 16:9

  const resizeFrame = (
    event: PointerEvent<HTMLDivElement>,
    interaction: InteractionState,
  ) => {
    if (!base || !interaction.corner) return;

    const initial = interaction.initialCrop;

    const isLeft =
      interaction.corner === 'tl' ||
      interaction.corner === 'bl';

    const isTop =
      interaction.corner === 'tl' ||
      interaction.corner === 'tr';

    const directionX = isLeft ? -1 : 1;
    const directionY = isTop ? -1 : 1;

    // Противоположный угол остаётся неподвижным

    const anchorX = isLeft
      ? initial.x + initial.width
      : initial.x;

    const anchorY = isTop
      ? initial.y + initial.height
      : initial.y;

    const deltaX =
      event.clientX - interaction.pointerX;

    const deltaY =
      event.clientY - interaction.pointerY;

    // Размеры базовой рамки в пикселях

    const baseWidthPx =
      base.width * interaction.stageWidth;

    const baseHeightPx =
      base.height * interaction.stageHeight;

    const vectorX = directionX * baseWidthPx;
    const vectorY = directionY * baseHeightPx;

    const vectorLengthSquared =
      vectorX * vectorX +
      vectorY * vectorY;

    if (vectorLengthSquared === 0) return;

    const initialScale =
      initial.width / base.width;

    const deltaScale =
      (
        deltaX * vectorX +
        deltaY * vectorY
      ) / vectorLengthSquared;

    // Максимально допустимый размер рамки
    // относительно неподвижного угла

    const availableWidth = isLeft
      ? anchorX
      : 1 - anchorX;

    const availableHeight = isTop
      ? anchorY
      : 1 - anchorY;

    const maxScale = Math.min(
      1,
      availableWidth / base.width,
      availableHeight / base.height,
    );

    const minScale = Math.min(
      1 / MAX_ZOOM,
      maxScale,
    );

    const scale = clamp(
      initialScale + deltaScale,
      minScale,
      maxScale,
    );

    // Ширина и высота изменяются пропорционально

    const width = base.width * scale;
    const height = base.height * scale;

    const x = isLeft
      ? anchorX - width
      : anchorX;

    const y = isTop
      ? anchorY - height
      : anchorY;

    onChange({
      x: clamp(
        x,
        0,
        Math.max(0, 1 - width),
      ),

      y: clamp(
        y,
        0,
        Math.max(0, 1 - height),
      ),

      width,
      height,
    });
  };

  // Обработка движения указателя

  const handlePointerMove = (
    event: PointerEvent<HTMLDivElement>,
  ) => {
    const interaction = interactionRef.current;

    if (
      !interaction ||
      interaction.pointerId !== event.pointerId
    ) {
      return;
    }

    event.preventDefault();

    if (interaction.mode === 'move') {
      moveFrame(event, interaction);
    } else {
      resizeFrame(event, interaction);
    }
  };

  // Завершение перемещения или изменения размера

  const stopInteraction = () => {
    interactionRef.current = null;
    setInteractionMode(null);
  };

  return (
    <div className="news-crop">
      <div
        ref={stageRef}
        className="news-crop__stage"
        style={{
          width: imageRatio
            ? `min(100%, ${420 * imageRatio}px)`
            : '100%',
        }}
      >
        <img
          className="news-crop__image"
          src={imageSource(url)}
          alt="Исходная фотография"
          draggable={false}
          onLoad={(event) => {
            const image = event.currentTarget;

            setImageRatio(
              image.naturalWidth /
              image.naturalHeight,
            );
          }}
        />

        {frame && imageRatio > 0 && (
          <div
            className={`news-crop__frame${
              interactionMode === 'move'
                ? ' is-dragging'
                : interactionMode === 'resize'
                  ? ' is-resizing'
                  : ''
            }`}
            style={{
              left: `${frame.x * 100}%`,
              top: `${frame.y * 100}%`,
              width: `${frame.width * 100}%`,
              height: `${frame.height * 100}%`,
            }}
            onPointerDown={(event) =>
              startInteraction(event, 'move')
            }
            onPointerMove={handlePointerMove}
            onPointerUp={stopInteraction}
            onPointerCancel={stopInteraction}
            onLostPointerCapture={stopInteraction}
          >
            <span className="news-crop__grid" />

            {corners.map((corner) => (
              <div
                key={corner}
                className={`news-crop__corner news-crop__corner--${corner}`}
                aria-hidden="true"
                onPointerDown={(event) =>
                  startInteraction(
                    event,
                    'resize',
                    corner,
                  )
                }
              />
            ))}
          </div>
        )}
      </div>

      {imageRatio > 0 && (
        <div className="news-crop__controls">
          <label>
            <span className="news-crop__zoom-label">
              Масштаб
              <span>{zoom.toFixed(2)}×</span>
            </span>

            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.05}
              value={clamp(zoom, 1, MAX_ZOOM)}
              onChange={(event) =>
                changeZoom(
                  Number(event.target.value),
                )
              }
            />
          </label>

          <button
            type="button"
            onClick={() =>
              onChange(defaultCrop(imageRatio))
            }
          >
            Сбросить
          </button>
        </div>
      )}
    </div>
  );
}