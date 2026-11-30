export async function showCatMeal(cat, food) {
  const meal = document.createElement('span');
  meal.className = 'cat-meal';
  meal.setAttribute('aria-hidden', 'true');

  const art = document.createElement('img');
  art.className = 'cat-meal-art';
  art.src = food.image;
  art.alt = '';
  meal.append(art);
  if (food.can) {
    meal.dataset.can = food.can;
    const interior = document.createElement('span');
    interior.className = 'cat-meal-can-interior';
    meal.append(interior);
    const front = art.cloneNode();
    front.className = 'cat-meal-can-front';
    meal.append(front);
  }

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cat.dataset.meal = food.can ? 'can' : 'solid';
  cat.prepend(meal);
  try {
    await new Promise(resolve => setTimeout(resolve, reduceMotion ? 1600 : 5200));
  } finally {
    meal.remove();
    delete cat.dataset.meal;
  }
}
