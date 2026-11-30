export const catAccessoriesKey = 'fivey_cat_accessories';
export const catAccessoryCatalog = [
  { id: 'mini-party-hat', name: 'Mini Party Hat', slot: 'head', price: 4, xp: 50,
    image: new URL('./cat-mini-party-hat.png', import.meta.url).href },
  { id: 'sombrero-hat', name: 'Sombrero Hat', slot: 'head', price: 8, xp: 100,
    image: new URL('./cat-sombrero-hat.png', import.meta.url).href },
  { id: 'propeller-hat', name: 'Propeller Hat', slot: 'head', price: 13, xp: 140,
    image: new URL('./cat-propeller-hat.png', import.meta.url).href },
  { id: 'cowboy-hat', name: 'Cowboy Hat', slot: 'head', price: 20, xp: 190,
    image: new URL('./cat-cowboy-hat.png', import.meta.url).href },
  { id: 'detective-hat', name: 'Detective Hat', slot: 'head', price: 30, xp: 250,
    image: new URL('./cat-detective-hat.png', import.meta.url).href },
  { id: 'knit-bonnets', name: 'Knit Bonnets', slot: 'head', price: 36, xp: 330,
    image: new URL('./cat-knit-bonnets.png', import.meta.url).href },
  { id: 'mini-pink-bow', name: 'Mini Pink Bow', slot: 'head', price: 45, xp: 400,
    image: new URL('./cat-mini-pink-bow.png', import.meta.url).href },
  { id: 'crown', name: 'Crown', personalized: true, slot: 'head', price: 100, xp: 2000,
    image: new URL('./cat-crown.png', import.meta.url).href }
];

export function catAccessoriesFor(user) {
  const saved = user?.user_metadata?.[catAccessoriesKey];
  const owned = Array.isArray(saved?.owned)
    ? catAccessoryCatalog.filter(item => saved.owned.includes(item.id))
    : [];
  const equipped = Object.fromEntries(owned
    .filter(item => saved.equipped?.[item.slot] === item.id)
    .map(item => [item.slot, item.id]));
  return { owned: owned.map(item => item.id), equipped };
}

const slots = [...new Set(catAccessoryCatalog.map(item => item.slot))];
export const catAccessoryLayers = slots.map(slot =>
  `<span class="cat-accessory-layer" data-accessory-slot="${slot}" aria-hidden="true"></span>`
).join('');

export function dressCat(cat, user) {
  const { equipped } = catAccessoriesFor(user);
  for (const slot of slots) {
    const item = catAccessoryCatalog.find(item => item.id === equipped[slot]);
    if (item) cat.style.setProperty('--cat-accessory-' + slot, `url("${item.image}")`);
    else cat.style.removeProperty('--cat-accessory-' + slot);
  }
}

// Sitting, sleeping, petting, and eating use the rig's own articulated head.
// The sprite strips have their own coordinates and inherit facing from their parents.
export const catAccessoryStyles = `
.grogy-cat .cat-accessory-layer {
  position:absolute; z-index:2; pointer-events:none;
  translate:-50% -100%; transform-origin:50% 100%;
  background-repeat:no-repeat; background-size:contain; background-position:center bottom;
}
.grogy-cat [data-accessory-slot="head"] {
  left:var(--hat-x, 28%); top:var(--hat-y, 18%); width:var(--hat-width, 31%); aspect-ratio:1;
  rotate:var(--hat-tilt, -7deg); background-image:var(--cat-accessory-head, none);
}
.grogy-cat .cat-walker, .grogy-cat .cat-groomer { overflow:visible; }
.grogy-cat :is(.cat-walker,.cat-groomer) > .cat-sprite-strip {
  position:absolute; inset:0; overflow:hidden;
}
.grogy-cat .cat-walker { --hat-x:84%; --hat-y:17%; --hat-width:17%; --hat-tilt:8deg; }
.grogy-cat .cat-groomer { --hat-x:29%; --hat-y:16%; --hat-width:31%; }
@media (prefers-reduced-motion:no-preference) {
  .grogy-cat[data-state="grooming"] .cat-groomer [data-accessory-slot="head"] {
    animation:cat-groom-hat 2583ms linear both;
  }
}
@keyframes cat-groom-hat {
  0% { left:29%; top:16%; rotate:-7deg; }
  14%, 68% { left:27%; top:21%; rotate:-13deg; }
  78% { left:28%; top:18%; rotate:-10deg; }
  100% { left:29%; top:16%; rotate:-7deg; }
}
`;
