const sprite = new URL('./grogy-toy-play.webp?v=2', import.meta.url);
const framesPerSecond = 12;
const columns = 8;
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

let spriteReady;
export function loadToyAnimation() {
  if (!spriteReady) {
    const preload = new Image();
    preload.src = sprite.href;
    spriteReady = preload.decode().catch(() => {
      spriteReady = undefined;
      return false;
    }).then(result => result !== false);
  }
  return spriteReady;
}

export const toyAnimationStyles = `
.grogy-cat[data-toy-side] > .cat-rig { visibility:hidden; }
.grogy-cat .cat-toy-clip {
  position:absolute; z-index:3; width:198%; aspect-ratio:7 / 4;
  left:-20%; bottom:-11%; pointer-events:none;
}
.grogy-cat[data-toy-side="left"] .cat-toy-clip { left:-78%; scale:-1 1; }
.cat-toy-clip .cat-toy-actor {
  position:absolute; z-index:1; inset:0; background-repeat:no-repeat; background-size:800% 800%;
}
.cat-toy-clip .cat-toy-prop {
  position:absolute; width:35%; height:62%; object-fit:contain; max-width:none;
  translate:-50% -50%; user-select:none; pointer-events:none;
}
`;

function propPose(frame) {
  const index = propTrack.findIndex(key => key[0] >= frame);
  if (index <= 0) return propTrack[index === 0 ? 0 : propTrack.length - 1].slice(1);
  const [start, ...from] = propTrack[index - 1];
  const [end, ...to] = propTrack[index];
  const weight = (frame - start) / (end - start);
  return from.map((value, axis) => value + (to[axis] - value) * weight);
}

export function playToyAnimation(cat, picture, side) {
  const stage = document.createElement('span');
  stage.className = 'cat-toy-clip';
  stage.setAttribute('aria-hidden', 'true');
  picture.className = 'cat-toy-prop';
  const actor = document.createElement('span');
  actor.className = 'cat-toy-actor';
  actor.style.backgroundImage = 'url("' + sprite.href + '")';
  stage.append(picture, actor);
  cat.dataset.toySide = side;
  cat.append(stage);

  function draw(frame) {
    const x = frame % columns * 100 / (columns - 1);
    const y = Math.floor(frame / columns) * 100 / (columns - 1);
    actor.style.backgroundPosition = x + '% ' + y + '%';
    const [toyX, toyY, tilt] = propPose(frame);
    picture.style.left = toyX / 336 * 100 + '%';
    picture.style.top = toyY / 192 * 100 + '%';
    picture.style.rotate = tilt + 'deg';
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
    stage.remove();
    delete cat.dataset.toySide;
  };
}
