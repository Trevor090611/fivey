export async function showCatMeal(cat, food) {
  const meal = document.createElement('span');
  meal.className = 'cat-meal';
  meal.setAttribute('aria-hidden', 'true');

  const art = new Image();
  art.className = 'cat-meal-art';
  art.src = food.image;
  art.alt = '';
  await art.decode();
  meal.append(art);

  let foreground;
  if (food.can) {
    meal.dataset.can = food.can;
    const interior = document.createElement('span');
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
  }

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cat.dataset.meal = food.can ? 'can' : 'solid';
  cat.prepend(meal);
  if (foreground) cat.append(foreground);
  try {
    await new Promise(resolve => setTimeout(resolve, reduceMotion ? 1600 : 5200));
  } finally {
    meal.remove();
    foreground?.remove();
    delete cat.dataset.meal;
  }
}
