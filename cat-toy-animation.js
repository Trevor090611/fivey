import { catAccessoryLayers } from './cat-accessories.js?v=11';

const sprite = new URL('./grogy-toy-play-fixed.webp', import.meta.url);
const framesPerSecond = 12;
const columns = 8;
const frameWidth = 224;
const frameHeight = 128;
let atlas;
const frameCount = 62;
export const toyPlayDuration = Math.ceil(frameCount / framesPerSecond * 1000);

// The reference prop's center and tilt at key moments. Other frames are interpolated.
const propTrack = [
  [0, 232, 118, 0], [18, 236, 119, 0], [21, 238, 122, 3],
  [24, 246, 124, 5], [29, 250, 126, 8], [33, 254, 128, 5],
  [35, 272, 122, 0], [37, 267, 124, 4], [39, 269, 128, -8],
  [42, 261, 134, -10], [45, 244, 130, -4], [49, 238, 128, 0],
  [54, 246, 128, 2], [61, 237, 126, 0]
];

// Head anchors in percent of a single sprite frame, measured at changes of pose.
const headTrack = [
  [0, 42, 22, 5], [5, 41, 23, 8], [9, 44, 23, 5], [14, 46, 22, 8],
  [19, 46, 31, 12], [21, 53, 35, 15], [24, 55, 32, 14], [28, 55, 34, 16],
  [32, 56, 33, 15], [34, 54, 34, 15], [36, 51, 21, 17], [39, 67, 35, 23],
  [42, 62, 32, 21], [45, 52, 26, 20], [48, 43, 24, 16], [51, 51, 30, 19],
  [54, 51, 31, 18], [56, 42, 22, 2], [61, 42, 23, 1]
];

let spriteReady;
export function loadToyAnimation() {
  if (!spriteReady) {
    const preload = new Image();
    preload.src = sprite.href;
    spriteReady = preload.decode().then(() => {
      atlas = preload;
      return true;
    }).catch(() => {
      spriteReady = undefined;
      return false;
    });
  }
  return spriteReady;
}

export const toyAnimationStyles = `

.grogy-cat .cat-toy-clip {
  position:absolute; z-index:3; width:238%; aspect-ratio:7 / 4;
  left:-31%; bottom:-16%; pointer-events:none; --hat-width:18%;
}
.grogy-cat[data-toy-side="left"] .cat-toy-clip { left:-107%; scale:-1 1; }
.cat-toy-clip .cat-toy-actor {
  position:absolute; z-index:1; inset:0; width:100%; height:100%;
}
.cat-toy-clip .cat-toy-prop {
  position:absolute; width:35%; height:62%; object-fit:contain; max-width:none;
  translate:-50% -50%; user-select:none; pointer-events:none;
}
`;

function poseAt(track, frame) {
  const index = track.findIndex(key => key[0] >= frame);
  if (index <= 0) return track[index === 0 ? 0 : track.length - 1].slice(1);
  const [start, ...from] = track[index - 1];
  const [end, ...to] = track[index];
  const weight = (frame - start) / (end - start);
  return from.map((value, axis) => value + (to[axis] - value) * weight);
}

export function playToyAnimation(cat, picture, side) {
  const stage = document.createElement('span');
  stage.className = 'cat-toy-clip';
  stage.setAttribute('aria-hidden', 'true');
  picture.className = 'cat-toy-prop';
  const actor = document.createElement('canvas');
  actor.className = 'cat-toy-actor';
  actor.width = frameWidth;
  actor.height = frameHeight;
  const pixels = actor.getContext('2d');
  stage.append(picture, actor);
  stage.insertAdjacentHTML('beforeend', catAccessoryLayers);
  cat.dataset.toySide = side;
  cat.append(stage);
  const rigFade = cat.querySelector('.cat-rig')?.animate([
    { opacity: 1 }, { opacity: 0, offset: .055 }, { opacity: 0, offset: .945 }, { opacity: 1 }
  ], { duration: toyPlayDuration, fill: 'both' });
  stage.animate([
    { opacity: 0 }, { opacity: 1, offset: .055 }, { opacity: 1, offset: .945 }, { opacity: 0 }
  ], { duration: toyPlayDuration, fill: 'both' });

  function draw(frame) {
    const x = frame % columns * frameWidth;
    const y = Math.floor(frame / columns) * frameHeight;
    pixels.clearRect(0, 0, frameWidth, frameHeight);
    pixels.drawImage(atlas, x, y, frameWidth, frameHeight, 0, 0, frameWidth, frameHeight);

    // Use the same scale and anchor as the repaired source frames.
    const shotScale = frame <= 34 ? 1 : frame <= 47
      ? 1 - (frame - 34) * .05 / 13
      : .95 - (frame - 47) * .06 / 14;
    const alignX = position => 76 / 224 * 100 + (position - 76 / 224 * 100) * shotScale;
    const alignY = position => 113 / 128 * 100 + (position - 113 / 128 * 100) * shotScale;
    const [toyX, toyY, tilt] = poseAt(propTrack, frame);
    picture.style.left = alignX(toyX / 336 * 100) + '%';
    picture.style.top = alignY(toyY / 192 * 100) + '%';
    picture.style.rotate = tilt + 'deg';
    const [headX, headY, headTilt] = poseAt(headTrack, frame);
    stage.style.setProperty('--hat-x', alignX(headX) + '%');
    stage.style.setProperty('--hat-y', alignY(headY + 3) + '%');
    stage.style.setProperty('--hat-tilt', headTilt + 'deg');
  }

  const startedAt = performance.now();
  let lastFrame = 0;
  let animation;
  function tick(now) {
    const frame = Math.min(frameCount - 1, Math.floor(Math.max(0, now - startedAt) * framesPerSecond / 1000));
    if (frame !== lastFrame) {
      draw(frame);
      lastFrame = frame;
    }
    if (frame < frameCount - 1) animation = requestAnimationFrame(tick);
  }
  draw(0);
  animation = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(animation);
    rigFade?.cancel();
    stage.remove();
    delete cat.dataset.toySide;
  };
}
