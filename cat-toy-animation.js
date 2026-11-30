export const toyPlayDuration = 5200;

export const toyAnimationStyles = `
.grogy-cat[data-toy-side] > .cat-rig { z-index:2; }
.grogy-cat[data-toy-side="left"] > .cat-rig { scale:1 1; }
.grogy-cat[data-toy-side="right"] > .cat-rig { scale:-1 1; }
.grogy-cat .cat-toy-prop {
  position:absolute; z-index:1; left:-13%; top:49%; width:46%; height:54%;
  max-width:none; object-fit:contain; object-position:center bottom;
  transform-origin:50% 90%; user-select:none; pointer-events:none;
}
.grogy-cat[data-toy-side="right"] .cat-toy-prop { left:auto; right:-13%; }
`;

export function playToyAnimation(cat, picture, side) {
  const rig = cat.querySelector('.cat-rig');
  const head = rig.querySelector('.cat-head');
  const direction = side === 'left' ? -1 : 1;
  cat.dataset.toySide = side;
  picture.className = 'cat-toy-prop';
  cat.append(picture);

  // Keep the seated drawing and its accessories throughout the motion.
  const timing = { duration: toyPlayDuration, fill: 'both', easing: 'ease-in-out' };
  const lean = (offset, x, y, angle) => ({
    offset, translate: `${x * direction}% ${y}%`, rotate: `${angle * direction}deg`
  });
  const movements = [
    rig.animate([
      lean(0, 0, 0, 0), lean(.16, 0, 0, 0), lean(.31, 3, 1, 2),
      lean(.66, 3, 1, 2), lean(.83, 0, 0, 0), lean(1, 0, 0, 0)
    ], timing),
    head.animate([
      lean(0, 0, 0, 0), lean(.13, 0, -1, -3), lean(.27, 11, 13, 8),
      lean(.39, 9, 18, 4), lean(.51, 13, 12, 10), lean(.64, 9, 17, 5),
      lean(.80, 0, -1, -2), lean(.9, 0, 0, 0), lean(1, 0, 0, 0)
    ], timing),
    picture.animate([
      { offset: 0, opacity: 0, scale: .85 },
      { offset: .13, opacity: 1, scale: 1 },
      { offset: .26, rotate: '0deg' },
      { offset: .39, rotate: `${6 * direction}deg` },
      { offset: .51, rotate: `${-3 * direction}deg` },
      { offset: .65, rotate: `${4 * direction}deg` },
      { offset: .78, rotate: '0deg' },
      { offset: .91, opacity: 1, scale: 1 },
      { offset: 1, opacity: 0, scale: .85 }
    ], timing)
  ];
  for (const lid of head.querySelectorAll('.cat-lid')) {
    movements.push(lid.animate([
      { offset: 0, transform: 'scaleY(0)' },
      { offset: .19, transform: 'scaleY(0)' },
      { offset: .30, transform: 'scaleY(1)' },
      { offset: .69, transform: 'scaleY(1)' },
      { offset: .82, transform: 'scaleY(0)' },
      { offset: 1, transform: 'scaleY(0)' }
    ], timing));
  }

  return () => {
    for (const movement of movements) movement.cancel();
    picture.remove();
    delete cat.dataset.toySide;
  };
}
