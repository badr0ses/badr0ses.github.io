(() => {
  'use strict';
  const settings = window.BAD_ROSES_ADVENT;
  const doors = document.getElementById('advent-doors');
  const dialog = document.getElementById('advent-dialog');
  const status = document.getElementById('advent-status');
  const code = document.getElementById('advent-code');
  const gift = document.getElementById('advent-code-gift');
  const reward = document.getElementById('advent-reward');
  const copyStatus = document.getElementById('advent-copy-status');
  const copyButton = document.getElementById('advent-copy');
  if (!settings || !doors || !dialog) return;

  // Centres measured against the supplied 1100 × 619 annotated reference.
  // Percentage positions keep every door aligned with the unmarked artwork.
  const positions = [
    [69, 543], [966, 349], [681, 110], [169, 533], [151, 230],
    [193, 430], [321, 42], [918, 237], [794, 529], [914, 302],
    [76, 214], [196, 357], [513, 552], [525, 44], [941, 486],
    [967, 214], [858, 481], [129, 69], [489, 182], [127, 297],
    [223, 142], [768, 400], [722, 52], [708, 568], [1045, 173]
  ];
  const buttons = [];
  let openedDay = null;
  let lastStatus = '';
  const storageKey = `bad-roses-advent-opened-${settings.year}`;
  let openedDays = new Set();
  function readProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) saved.filter(day => Number.isInteger(day) && day >= 1 && day <= 25).forEach(day => openedDays.add(day));
    } catch {
      // Keep marks for this visit if storage is blocked or contains invalid data.
    }
  }
  function rememberOpened(day) {
    readProgress();
    openedDays.add(day);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...openedDays]));
    } catch {
      document.getElementById('advent-progress-note').textContent = 'Your browser cannot save these marks. They will stay for this page visit only. Opened marks track popups, not in-game redemption.';
    }
  }
  readProgress();

  function currentDay() {
    const now = new Date();
    return now.getFullYear() === settings.year && now.getMonth() === 11 && now.getDate() <= 25
      ? now.getDate() : null;
  }

  function clearGift() {
    openedDay = null;
    code.textContent = '';
    reward.textContent = '';
    gift.hidden = true;
    copyStatus.textContent = '';
  }

  function refresh() {
    const today = currentDay();
    const now = new Date();
    const start = new Date(settings.year, 11, 1);
    const message = today
      ? `It’s ${today} December where you are. Find number ${today} to open today’s gift.`
      : now < start
        ? `The magic begins on 1 December ${settings.year}. Come back to open your first gift.`
        : `This year’s calendar has ended. Thank you for celebrating with us!`;
    if (message !== lastStatus) {
      status.textContent = message;
      lastStatus = message;
    }
    buttons.forEach((button, index) => {
      const day = index + 1;
      const opened = openedDays.has(day);
      const missed = !opened && now >= new Date(settings.year, 11, day + 1);
      button.disabled = day !== today;
      button.classList.toggle('is-opened', opened);
      button.classList.toggle('is-missed', missed);
      button.firstElementChild.textContent = opened ? '✓' : missed ? '−' : '';
      const state = opened ? ' — opened' : missed ? ' — missed' : '';
      button.setAttribute('aria-label', `${day} December${state}${day === today ? ' — open today’s gift' : ' — locked'}`);
    });
    if (dialog.open && openedDay !== today) dialog.close();
    return today;
  }

  function openDay(day) {
    // Recheck on every click, including a tab left open across midnight.
    if (refresh() !== day) return;
    openedDay = day;
    const dailyCode = settings.codes?.[day];
    const hasCode = typeof dailyCode === 'string' && dailyCode.trim().length > 0;
    document.getElementById('advent-dialog-title').textContent = `${day} December`;
    document.getElementById('advent-dialog-message').textContent = hasCode
      ? 'A little Christmas treat, just for you! Redeem this code in Nalya Legacy. Happy holidays!'
      : 'Today’s code hasn’t been added yet. Please check back later for your Christmas gift!';
    code.textContent = hasCode ? dailyCode : '';
    const rewardName = settings.rewards?.[day]?.name;
    reward.textContent = hasCode && typeof rewardName === 'string' ? rewardName : '';
    reward.hidden = !reward.textContent;
    gift.hidden = !hasCode;
    copyStatus.textContent = '';
    copyButton.disabled = false;
    if (!dialog.open) dialog.showModal();
    rememberOpened(day);
    refresh();
  }

  positions.forEach(([x, y], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'advent-door';
    button.dataset.day = String(index + 1);
    button.style.left = `${x / 1100 * 100}%`;
    button.style.top = `${y / 619 * 100}%`;
    button.disabled = true;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'advent-dialog');
    const mark = document.createElement('span');
    mark.className = 'advent-door-mark';
    mark.setAttribute('aria-hidden', 'true');
    button.append(mark);
    button.addEventListener('click', () => openDay(index + 1));
    buttons.push(button);
    doors.append(button);
  });

  copyButton.addEventListener('click', async () => {
    const day = openedDay;
    if (refresh() !== day || day === null || gift.hidden) return;
    try {
      await navigator.clipboard.writeText(code.textContent);
      if (openedDay === day && currentDay() === day && dialog.open) {
        copyStatus.textContent = 'Copied! Your code is ready to redeem in the game.';
      }
    } catch {
      if (openedDay === day && dialog.open) {
        copyStatus.textContent = 'Select the code above and copy it manually.';
      }
    }
  });
  dialog.addEventListener('close', clearGift);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  window.addEventListener('focus', refresh);
  window.addEventListener('hashchange', () => {
    if (dialog.open) dialog.close();
    refresh();
  });
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) {
      openedDays = new Set();
      readProgress();
      refresh();
    }
  });
  // A short refresh also picks up device timezone changes while the page is open.
  setInterval(refresh, 1000);
  refresh();
})();
