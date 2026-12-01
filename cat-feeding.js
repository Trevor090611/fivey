// Grogy's meal: the food lands on a plate (or its can) in front of him, he sniffs it, takes four
// bites (bite marks appear and crumbs fly), chews with happy closed eyes, licks his lips, and
// finishes with a smile and floating hearts. Everything runs on one timeline (milliseconds).
const duration = 7000;
const reducedDuration = 1600;
const biteTimes = [1400, 2450, 3500, 4550];
const chewLength = 960;
const lickStart = 5650;
// The moment Grogy is done: he smiles, hearts float up and onFinished runs (the page meows).
const finishedAt = 6150;

// Poses. Grogy reaches the food by leaning and crouching his whole body (pivoting near his back
// paws) while his head only nods a little at the neck, so the head always stays joined to the body.
// body: [lift %, lean deg, widen, squash]; head: [translate x %, translate y %, nod deg].
const poses = {
  rest: { body: [0, 0, 1, 1], head: [0, 0, 0] },
  look: { body: [0, -2, 1.01, .98], head: [-1, 1, -6] },
  sniff: { body: [-1, -5, 1.02, .95], head: [-2, 4, -12] },
  sniffUp: { body: [-1, -5, 1.02, .95], head: [-2, 2, -9] },
  dip: { body: [-2, -8, 1.04, .9], head: [-3, 6, -17] },
  chewA: { body: [-1.5, -6, 1.03, .93], head: [-2, 4, -12] },
  chewB: { body: [-1.5, -6, 1.03, .93], head: [-2, 3, -9] },
  lick: { body: [0, -1, 1, .99], head: [-1, 1, 3] }
};

// Mouth openings: 0 is the drawn closed mouth, 1 is wide open.
const closed = 0;
const chewOpen = .55;
const wide = 1;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const at = (time, frame) => ({ offset: Math.min(time / duration, 1), ...frame });

// Finds where the food is drawn inside its picture (ignoring transparent edges) and its main colour,
// so bites land on the food itself and crumbs match it.
function inspectFood(image) {
  const size = 64;
  const fallback = { top: 0, bottom: 100, left: 0, right: 100, color: '#c98a4b' };
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    // Percentages of the picture itself; placeInBox converts them to the element's box.
    context.drawImage(image, 0, 0, size, size);
    const { data } = context.getImageData(0, 0, size, size);
    let top = size, bottom = -1, left = size, right = -1, red = 0, green = 0, blue = 0, count = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const index = (y * size + x) * 4;
        if (data[index + 3] < 140) continue;
        top = Math.min(top, y); bottom = Math.max(bottom, y);
        left = Math.min(left, x); right = Math.max(right, x);
        red += data[index]; green += data[index + 1]; blue += data[index + 2]; count++;
      }
    }
    if (!count) return fallback;
    const percent = value => value / size * 100;
    return {
      top: percent(top), bottom: percent(bottom + 1), left: percent(left), right: percent(right + 1),
      color: `rgb(${Math.round(red / count)} ${Math.round(green / count)} ${Math.round(blue / count)})`
    };
  } catch {
    return fallback;
  }
}

// The picture is drawn with object-fit: contain, centred across and resting on the bottom edge
// (object-position: 50% 100%), so map picture percentages onto the element's own box.
function placeInBox(food, image, element) {
  const box = element.getBoundingClientRect();
  if (!box.width || !box.height || !image.naturalWidth) return food;
  const pictureRatio = image.naturalWidth / image.naturalHeight;
  const boxRatio = box.width / box.height;
  let width = 100, height = 100, left = 0, top = 0;
  if (pictureRatio > boxRatio) {
    height = boxRatio / pictureRatio * 100;
    top = 100 - height;
  } else {
    width = pictureRatio / boxRatio * 100;
    left = (100 - width) / 2;
  }
  return {
    ...food,
    top: top + food.top * height / 100, bottom: top + food.bottom * height / 100,
    left: left + food.left * width / 100, right: left + food.right * width / 100
  };
}

// Foods whose picture comes with its own dish. Grogy eats only the band of the picture between
// eatTop and eatBottom (percent of the picture's height) and leaves the dish alone; a bowl's inside
// (an ellipse, percent of the picture) shows empty once the food in it is gone.
const dishes = {
  'cat-roasted-turkey.png': { eatTop: 33, eatBottom: 69 },
  'cat-soft-centered-kibble.png': { eatTop: 11, eatBottom: 34, bowl: { cx: 50, cy: 41, rx: 30, ry: 6.2 } }
};

function dishFor(image) {
  const file = new URL(image, location.href).pathname.split('/').pop();
  return dishes[file] ?? null;
}

// The food still left after a number of bites: the top edge moves down with a round bite mark.
// After the last bite nothing is left above the bottom of the eaten band.
function biteShape(food, bites) {
  const height = food.bottom - food.top;
  const width = food.right - food.left;
  const eaten = [0, .24, .47, .72, 1][bites];
  const top = food.top + height * eaten;
  const centre = food.left + width * [.7, .66, .58, .7, .62][bites];
  const radius = width * .2;
  const depth = bites === 0 || bites === 4 ? 0 : height * .12;
  const points = [];
  for (let step = 0; step <= 16; step++) {
    const x = step / 16 * 100;
    const distance = (x - centre) / radius;
    const y = top + (Math.abs(distance) < 1 ? depth * Math.sqrt(1 - distance * distance) : 0);
    points.push(`${x.toFixed(1)}% ${Math.min(y, 100).toFixed(1)}%`);
  }
  return `polygon(${points.join(', ')}, 100% 100%, 0% 100%)`;
}

// The pose timeline shared by the body and the head.
function poseTimeline() {
  const steps = [
    [0, 'rest'], [350, 'look'],
    // Sniff: lean toward the food and give it three quick nudges.
    [700, 'sniff'], [830, 'sniffUp'], [960, 'sniff'], [1090, 'sniffUp'], [1220, 'sniff']
  ];
  for (const start of biteTimes) {
    steps.push([start + 150, 'dip', 'cubic-bezier(.3,0,.2,1)']);
    // Chew: lift a little and bob quickly.
    for (let chew = 0; chew < 6; chew++) steps.push([start + 260 + chew * 120, chew % 2 ? 'chewB' : 'chewA']);
    steps.push([start + chewLength, 'sniff']);
  }
  steps.push([lickStart + 50, 'lick'], [6150, 'lick'], [6500, 'rest'], [duration, 'rest']);
  return steps;
}

function bodyFrames() {
  return poseTimeline().map(([time, name, easing = 'ease-in-out']) => {
    const [lift, lean, widen, squash] = poses[name].body;
    return at(time, { transform: `translateY(${lift}%) rotate(${lean}deg) scale(${widen}, ${squash})`, easing });
  });
}

function headFrames() {
  return poseTimeline().map(([time, name, easing = 'ease-in-out']) => {
    const [x, y, nod] = poses[name].head;
    return at(time, { translate: `${x}% ${y}%`, rotate: `${nod}deg`, easing });
  });
}

// The jaw opens as Grogy dips to the food, snaps shut on the bite, then opens and closes while he
// chews; it opens again for the lip lick.
function mouthFrames() {
  const open = (time, amount) => at(time, { transform: `scaleY(${amount})`, easing: 'ease-in-out' });
  const frames = [open(0, closed), open(1240, closed)];
  for (const start of biteTimes) {
    frames.push(open(start + 40, closed), open(start + 140, wide), open(start + 200, closed));
    for (let chew = 0; chew < 6; chew++) frames.push(open(start + 260 + chew * 120, chew % 2 ? closed : chewOpen));
    frames.push(open(start + chewLength, closed));
  }
  frames.push(open(lickStart, closed), open(lickStart + 80, .7), open(lickStart + 420, .7), open(lickStart + 520, closed),
    open(duration, closed));
  return frames;
}

// An open mouth drawn in the head picture's own coordinates (600 × 641), just under the nose.
// It folds up to nothing when closed so the drawing's own closed mouth shows.
function addMouth(cat) {
  const tongue = cat.querySelector('.cat-face .cat-tongue');
  if (!tongue) return null;
  const mouth = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  mouth.setAttribute('class', 'cat-meal-mouth');
  mouth.setAttribute('transform', 'rotate(-9 170 318)');
  mouth.innerHTML = `<g class="cat-meal-jaw">
    <path d="M144 312 Q170 308 196 312 Q195 340 170 346 Q145 340 144 312 Z" fill="#3a2625" stroke="#2a1b1a" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="170" cy="336" rx="15" ry="8" fill="#e9898c"/>
    <path d="M150 312 l4 9 l5 -10 Z M181 311 l5 10 l4 -9 Z" fill="#fffdf8" stroke="#2a1b1a" stroke-width="1.5" stroke-linejoin="round"/>
  </g>`;
  // Behind the licking tongue, in front of the rest of the face.
  tongue.before(mouth);
  return mouth;
}

// Eyes stay open while sniffing and before each bite, and close happily while chewing.
function eyeFrames() {
  const frames = [at(0, { transform: 'scaleY(0)' }), at(1350, { transform: 'scaleY(0)' })];
  for (const start of biteTimes) {
    frames.push(at(start + 240, { transform: 'scaleY(1)' }), at(start + chewLength - 40, { transform: 'scaleY(1)' }));
    frames.push(at(start + chewLength + 60, { transform: 'scaleY(.2)' }));
  }
  frames.push(at(lickStart, { transform: 'scaleY(1)' }), at(6600, { transform: 'scaleY(1)' }), at(6800, { transform: 'scaleY(0)' }));
  return frames;
}

function lashFrames(eyes) {
  return eyes.map(({ offset, transform }) => ({ offset, opacity: transform === 'scaleY(1)' ? 1 : 0 }));
}

function tongueFrames() {
  const hidden = { transform: 'translate(0, 0) scaleY(0)' };
  return [
    at(0, hidden), at(lickStart, hidden),
    at(lickStart + 100, { transform: 'translate(-45%, 0) scaleY(1)' }),
    at(lickStart + 260, { transform: 'translate(45%, 0) scaleY(1.1)' }),
    at(lickStart + 400, { transform: 'translate(-25%, 0) scaleY(1)' }),
    at(lickStart + 500, hidden), at(duration, hidden)
  ];
}

function tailFrames() {
  const frames = [];
  for (let time = 0, swing = 0; time < duration; time += 420, swing++) {
    frames.push(at(time, { rotate: `${swing % 2 ? -7 : 6}deg`, easing: 'ease-in-out' }));
  }
  frames.push(at(duration, { rotate: '0deg' }));
  return frames;
}

function scatterCrumbs(meal, food, bites, kind, keepSome) {
  const box = meal.getBoundingClientRect();
  const crumbs = [];
  const fromX = kind === 'can' ? 50 : food.left + (food.right - food.left) * [.7, .66, .58, .7][bites];
  const fromY = kind === 'can' ? 28 : food.top + (food.bottom - food.top) * [0, .24, .47, .72][bites];
  const floor = kind === 'can' ? 96 : 84;
  for (let index = 0; index < 6; index++) {
    const crumb = document.createElement('span');
    crumb.className = 'cat-meal-crumb';
    crumb.style.left = fromX + '%';
    crumb.style.top = fromY + '%';
    crumb.style.background = food.color;
    meal.append(crumb);
    const stays = index < 2 && keepSome;
    const direction = index % 2 ? 1 : -1;
    const spreadX = direction * (8 + Math.random() * 22) / 100 * box.width;
    const riseY = -(6 + Math.random() * 12) / 100 * box.height;
    const landX = stays ? direction * (4 + Math.random() * 10) / 100 * box.width : spreadX * 1.5;
    const landY = (floor - fromY) / 100 * box.height * (stays ? 1 : .75);
    crumb.animate([
      { translate: '0 0', opacity: 1, scale: 1 },
      { translate: `${spreadX * .6}px ${riseY}px`, opacity: 1, scale: 1, offset: .35, easing: 'ease-in' },
      { translate: `${landX}px ${landY}px`, opacity: stays ? 1 : 0, scale: stays ? .9 : .6 }
    ], { duration: 520 + Math.random() * 200, easing: 'ease-out', fill: 'forwards' });
    crumbs.push(crumb);
  }
  return crumbs;
}

function floatHeart(cat, delay) {
  const heart = document.createElement('span');
  heart.className = 'cat-meal-heart';
  heart.textContent = '♥';
  heart.setAttribute('aria-hidden', 'true');
  heart.style.left = 22 + Math.random() * 22 + '%';
  cat.append(heart);
  heart.animate([
    { translate: '0 0', opacity: 0, scale: .5 },
    { translate: '-4px -10px', opacity: 1, scale: 1.1, offset: .25 },
    { translate: '6px -42px', opacity: 0, scale: .9 }
  ], { duration: 800, delay, easing: 'ease-out', fill: 'both' });
  return heart;
}

export async function showCatMeal(cat, food, { onFinished } = {}) {
  const finish = () => {
    try { onFinished?.(); } catch { /* A missing sound never stops the meal. */ }
  };
  const kind = food.can ? 'can' : 'solid';
  const meal = document.createElement('span');
  meal.className = 'cat-meal';
  meal.dataset.kind = kind;
  meal.setAttribute('aria-hidden', 'true');

  const art = new Image();
  art.className = 'cat-meal-art';
  art.src = food.image;
  art.alt = '';
  await art.decode();
  const details = inspectFood(art);
  const dish = kind === 'solid' ? dishFor(food.image) : null;

  let interior;
  let foreground;
  if (kind === 'can') {
    meal.dataset.can = food.can;
    meal.append(art);
    interior = document.createElement('span');
    interior.className = 'cat-meal-can-interior';
    meal.append(interior);
    // Keep the rim in front of the head while the food and interior stay behind it.
    const front = art.cloneNode();
    front.className = 'cat-meal-can-front';
    foreground = document.createElement('span');
    foreground.className = 'cat-meal cat-meal-foreground';
    foreground.dataset.can = food.can;
    foreground.setAttribute('aria-hidden', 'true');
    foreground.append(front);
  } else if (dish) {
    // The picture brings its own platter or bowl, so no extra plate goes under it.
    meal.dataset.dish = '';
    meal.append(art);
  } else {
    const plate = document.createElement('span');
    plate.className = 'cat-meal-plate';
    meal.append(plate, art);
  }

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cat.dataset.meal = kind;
  // A plate sits in front of Grogy; a can sits behind his head with only its rim in front.
  if (kind === 'can') cat.prepend(meal);
  else cat.append(meal);
  if (foreground) cat.append(foreground);
  const eats = dish ? { ...details, top: dish.eatTop, bottom: dish.eatBottom } : details;
  const target = kind === 'solid' ? placeInBox(eats, art, art) : details;

  // A bowl's inside, shown empty as the last of the food in it is eaten.
  let emptyBowl;
  if (dish?.bowl) {
    const { cx, cy, rx, ry } = dish.bowl;
    const area = placeInBox({ top: cy - ry, bottom: cy + ry, left: cx - rx, right: cx + rx }, art, art);
    const across = value => (art.offsetLeft + value / 100 * art.offsetWidth) / meal.offsetWidth * 100;
    const down = value => (art.offsetTop + value / 100 * art.offsetHeight) / meal.offsetHeight * 100;
    emptyBowl = document.createElement('span');
    emptyBowl.className = 'cat-meal-bowl-inside';
    emptyBowl.style.left = across(area.left) + '%';
    emptyBowl.style.width = across(area.right) - across(area.left) + '%';
    emptyBowl.style.top = down(area.top) + '%';
    emptyBowl.style.height = down(area.bottom) - down(area.top) + '%';
    meal.append(emptyBowl);
  }

  const animations = [];
  const extras = [];
  const timers = [];
  try {
    if (reduceMotion) {
      await wait(reducedDuration);
      finish();
      return;
    }
    const timing = { duration, fill: 'both' };
    const run = (element, frames) => element && animations.push(element.animate(frames, timing));

    // The meal drops into place, then fades away once it is finished.
    const arrive = [
      at(0, { translate: '0 -18%', opacity: 0, easing: 'cubic-bezier(.3,0,.5,1)' }),
      at(240, { translate: '0 3%', opacity: 1, easing: 'ease-out' }),
      at(380, { translate: '0 0', opacity: 1 }),
      at(6250, { translate: '0 0', opacity: 1 }),
      at(6700, { translate: '0 2%', opacity: 0 }),
      at(duration, { translate: '0 2%', opacity: 0 })
    ];
    run(meal, arrive);
    run(foreground, arrive);

    run(cat.querySelector('.cat-rig'), bodyFrames());
    run(cat.querySelector('.cat-head'), headFrames());
    const mouth = addMouth(cat);
    if (mouth) {
      extras.push(mouth);
      run(mouth.querySelector('.cat-meal-jaw'), mouthFrames());
    }
    const eyes = eyeFrames();
    cat.querySelectorAll('.cat-lid').forEach(lid => run(lid, eyes));
    cat.querySelectorAll('.cat-lash').forEach(lash => run(lash, lashFrames(eyes)));
    run(cat.querySelector('.cat-tongue'), tongueFrames());
    run(cat.querySelector('.cat-tail'), tailFrames());
    run(cat.querySelector('.pet-smile'), [
      at(0, { visibility: 'hidden' }), at(finishedAt, { visibility: 'hidden' }),
      at(6160, { visibility: 'visible' }), at(6850, { visibility: 'visible' }), at(6860, { visibility: 'hidden' })
    ]);

    // Bites: the food (or the full-looking can) gives way to bite marks or an emptier can.
    if (kind === 'solid') {
      const clip = [at(0, { clipPath: biteShape(target, 0) })];
      biteTimes.forEach((start, index) => {
        clip.push(at(start + 190, { clipPath: biteShape(target, index) }));
        clip.push(at(start + 230, { clipPath: biteShape(target, index + 1) }));
      });
      clip.push(at(duration, { clipPath: biteShape(target, 4) }));
      run(art, clip);
      if (emptyBowl) {
        // The heap goes first; the food inside the bowl empties out over the last two bites.
        const shown = [0, 0, 0, .55, 1];
        const empty = [at(0, { opacity: 0 })];
        biteTimes.forEach((start, index) => {
          empty.push(at(start + 190, { opacity: shown[index] }), at(start + 260, { opacity: shown[index + 1] }));
        });
        empty.push(at(duration, { opacity: 1 }));
        run(emptyBowl, empty);
      }
    } else {
      const empty = [at(0, { opacity: 0 })];
      biteTimes.forEach((start, index) => {
        empty.push(at(start + 190, { opacity: index / 4 }), at(start + 260, { opacity: (index + 1) / 4 }));
      });
      empty.push(at(duration, { opacity: 1 }));
      run(interior, empty);
    }

    biteTimes.forEach((start, index) => {
      timers.push(setTimeout(() => extras.push(...scatterCrumbs(meal, target, index, kind, kind === 'solid' && !dish)), start + 210));
    });
    [5900, 6050, 6200].forEach(delay => extras.push(floatHeart(cat, delay)));
    timers.push(setTimeout(finish, finishedAt));

    await wait(duration);
  } finally {
    timers.forEach(clearTimeout);
    animations.forEach(animation => animation.cancel());
    extras.forEach(element => element.remove());
    meal.remove();
    foreground?.remove();
    delete cat.dataset.meal;
  }
}
