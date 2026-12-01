const payouts = [0, 2, 4, 8, 10, 15];
export const clicksToOpen = 4;
export const chestMinimumPercent = 70;
const bonusStarChance = 0.30;

export function orbiesKey(account) {
  return 'fivey-orbies-v1:' + account;
}

function readWallet(account) {
  const saved = localStorage.getItem(orbiesKey(account));
  const wallet = saved?.startsWith('{') ? JSON.parse(saved) : { balance: Number(saved), chests: {} };
  if (!Number.isSafeInteger(wallet.balance) || wallet.balance < 0) wallet.balance = 0;
  return wallet;
}

export function getOrbiesBalance(account) {
  return readWallet(account).balance;
}

function updateWallet(account, change) {
  const key = orbiesKey(account);
  const update = () => {
    const wallet = readWallet(account);
    const result = change(wallet);
    saveWallet(key, wallet);
    return result;
  };
  return navigator.locks ? navigator.locks.request(key, update) : update();
}

function saveWallet(key, wallet) {
  localStorage.setItem(key, JSON.stringify(wallet));
  window.dispatchEvent(new Event('fivey:orbies-updated'));
}

export async function purchaseConsumable(account, amount, fulfill) {
  if (!account || !Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invalid Orbies payment');
  const key = orbiesKey(account);
  const purchase = async () => {
    const wallet = readWallet(account);
    if (wallet.balance < amount) return false;
    wallet.balance -= amount;
    saveWallet(key, wallet);
    try {
      await fulfill();
      return true;
    } catch (error) {
      const currentWallet = readWallet(account);
      currentWallet.balance += amount;
      saveWallet(key, currentWallet);
      throw error;
    }
  };
  return navigator.locks ? navigator.locks.request(key, purchase) : purchase();
}

export function addOrbies(account, amount) {
  if (!account || !Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invalid Orbies reward');
  return updateWallet(account, wallet => {
    wallet.balance += amount;
    return wallet.balance;
  });
}

export function spendOrbies(account, amount) {
  if (!account || !Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invalid Orbies payment');
  return updateWallet(account, wallet => {
    if (wallet.balance < amount) return false;
    wallet.balance -= amount;
    return true;
  });
}

export const cozySeatPrices = Object.freeze({ cardbox: 0, 'wooden-stool': 5, doormat: 7, 'folded-newspaper': 10, 'woven-straw-mat': 13, 'bath-towel': 15, 'fresh-laundry': 17, 'hardwood-windowsill': 20, 'low-footstool': 25, 'cushioned-perch': 27, 'covered-cat-cave': 35, sofa: 37, 'plush-donut-bed': 43, 'multi-tier-cat-tree-condo': 50, 'luxurious-sofa': 99 });
const defaultSeat = 'cardbox';

export function readCozySeats(wallet) {
  const saved = wallet.cozySeats;
  if (!saved || typeof saved !== 'object') return { owned: [], equipped: defaultSeat, updatedAt: 0 };
  const owned = Array.isArray(saved.owned) ? [...new Set(saved.owned.filter(id =>
    Object.hasOwn(cozySeatPrices, id) && cozySeatPrices[id] > 0))] : [];
  const equipped = owned.includes(saved.equipped) ? saved.equipped : defaultSeat;
  return { owned, equipped, updatedAt: Number.isFinite(saved.updatedAt) ? saved.updatedAt : 0 };
}

export function getCozySeats(account) {
  return readCozySeats(readWallet(account));
}

export function selectCozySeat(account, item, confirmed = false) {
  if (!account || !Object.hasOwn(cozySeatPrices, item)) throw new Error('Invalid cozy seat');
  return updateWallet(account, wallet => {
    const seats = readCozySeats(wallet);
    const price = cozySeatPrices[item];
    const buying = price > 0 && !seats.owned.includes(item);
    if (buying && !confirmed) return 'confirmation-required';
    if (buying && wallet.balance < price) return 'insufficient';
    if (buying) {
      wallet.balance -= price;
      seats.owned.push(item);
    }
    wallet.cozySeats = { ...seats, equipped: item, updatedAt: Date.now() };
    return buying ? 'purchased' : 'equipped';
  });
}

export function qualifiesForChest(correct, total) {
  return total > 0 && correct * 100 >= total * chestMinimumPercent;
}

export async function createChest(account, course, unit, total, practiceSetup, id = crypto.randomUUID()) {
  await updateWallet(account, wallet => {
    wallet.chests[id] ??= { course, unit, total, practiceSetup, clicks: 0, stars: 1 };
  });
  return id;
}

export function getChest(account, id) {
  if (!/^[0-9a-f-]{36}$/.test(id ?? '')) return null;
  return readWallet(account).chests[id] ?? null;
}

export function clickChest(account, id) {
  return updateWallet(account, wallet => {
    const chest = wallet.chests[id];
    if (!chest) throw new Error('Chest unavailable');
    if (chest.clicks >= clicksToOpen) return chest;
    chest.clicks++;
    if (Math.random() < bonusStarChance) chest.stars = Math.min(chest.stars + 1, payouts.length - 1);
    if (chest.clicks === clicksToOpen) {
      chest.reward = payouts[chest.stars];
      wallet.balance += chest.reward;
    }
    return chest;
  });
}
