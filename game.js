(() => {
  const sauces = [
    { name: 'House Ketchup', short: 'KETCHUP', note: 'sweet & tangy', color: '#c8432d', dark: '#8e281b' },
    { name: 'Smoky BBQ', short: 'SMOKY', note: 'slow-smoked', color: '#805039', dark: '#533020' },
    { name: 'Golden Mustard', short: 'MUSTARD', note: 'a little zing', color: '#e6ad35', dark: '#9a6715' },
    { name: 'Creamy Ranch', short: 'RANCH', note: 'cool & creamy', color: '#dbd0ae', dark: '#80785e' },
    { name: 'Zesty Mayo', short: 'ZESTY', note: 'lemon pepper', color: '#e6dba9', dark: '#867b4c' },
    { name: 'Green Heat', short: 'GREEN', note: 'jalapeño kick', color: '#678052', dark: '#3c5533' }
  ];
  const modes = {
    easy: { name: 'EASY', time: 30, count: 1 },
    medium: { name: 'MEDIUM', time: 25, count: 2 },
    hard: { name: 'HARD', time: 20, count: 3 }
  };
  const burgers = [
    { name: 'CHICKEN<br>SIMPLE', sticker: '#1<br>FRESH', className: '' },
    { name: 'BEEF<br>SIMPLE', sticker: '#2<br>CLASSIC', className: 'beef' },
    { name: 'BEEF<br>DOUBLE', sticker: '#3<br>DOUBLE', className: 'double' }
  ];
  const $ = (id) => document.getElementById(id);
  const screens = { start: $('start-screen'), game: $('game-screen'), end: $('end-screen') };
  let mode = 'easy', score = 0, orders = 0, streak = 0, secondsLeft = 30, startedAt = 0, timerFrame = 0, timePenalty = 0;
  let currentOrder = [], selected = new Set(), orderLocked = false, buttonOrder = sauces.map((_, i) => i), soundOn = true, audio = null;
  const bestKey = 'six-sauces-best-v1';
  const readBest = () => { try { return Number(localStorage.getItem(bestKey)) || 0; } catch (_) { return 0; } };

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => el.classList.toggle('active', key === name));
  }
  function playTone(kind) {
    if (!soundOn) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const now = audio.currentTime;
      const notes = kind === 'win' ? [523, 659, 784] : kind === 'wrong' ? [180, 135] : kind === 'complete' ? [659, 784, 988] : [440];
      notes.forEach((freq, i) => {
        const osc = audio.createOscillator(), gain = audio.createGain();
        osc.type = kind === 'wrong' ? 'triangle' : 'sine'; osc.frequency.setValueAtTime(freq, now + i * .085);
        gain.gain.setValueAtTime(.0001, now + i * .085); gain.gain.exponentialRampToValueAtTime(kind === 'wrong' ? .075 : .07, now + i * .085 + .012); gain.gain.exponentialRampToValueAtTime(.0001, now + i * .085 + .16);
        osc.connect(gain); gain.connect(audio.destination); osc.start(now + i * .085); osc.stop(now + i * .085 + .17);
      });
    } catch (_) { /* Audio is an enhancement; gameplay still works without it. */ }
  }
  function renderSauces() {
    const grid = $('sauce-grid'); grid.innerHTML = '';
    buttonOrder.forEach((idx, position) => {
      const sauce = sauces[idx], button = document.createElement('button');
      button.type = 'button'; button.className = 'sauce-button'; button.dataset.sauce = idx;
      button.setAttribute('aria-label', `${sauce.name}, position ${position + 1}`);
      button.innerHTML = `<span class="sauce-key">0${position + 1}</span><span class="bottle" style="--sauce:${sauce.color};--sauce-dark:${sauce.dark}"><span class="bottle-mark">6S</span></span><span class="sauce-info"><strong>${sauce.name}</strong><small>${sauce.note}</small></span>`;
      button.addEventListener('click', () => tapSauce(idx, button)); grid.appendChild(button);
    });
  }
  function newOrder() {
    orderLocked = false; selected = new Set();
    const pool = sauces.map((_, i) => i);
    currentOrder = [];
    while (currentOrder.length < modes[mode].count) currentOrder.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const burger = burgers[Math.floor(Math.random() * burgers.length)];
    $('burger-name').innerHTML = burger.name; $('burger-sticker').innerHTML = burger.sticker;
    $('mini-burger').classList.toggle('beef', burger.className === 'beef');
    $('mini-burger').classList.toggle('double', burger.className === 'double');
    $('ticket-number').textContent = `#${String(orders + 1).padStart(3, '0')}`;
    $('request-count').textContent = `${currentOrder.length} ${currentOrder.length === 1 ? 'NEEDED' : 'NEEDED'}`;
    $('order-hint').textContent = 'TAP THE MATCHING SAUCE BELOW';
    updateNeeded();
  }
  function updateNeeded() {
    $('needed-sauces').innerHTML = currentOrder.map(i => `<span class="needed-item ${selected.has(i) ? 'done' : ''}"><span class="sauce-dot" style="--sauce:${sauces[i].color}">${selected.has(i) ? '✓' : ''}</span>${sauces[i].name}</span>`).join('');
  }
  function shuffleButtons() {
    for (let i = buttonOrder.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [buttonOrder[i], buttonOrder[j]] = [buttonOrder[j], buttonOrder[i]]; }
    renderSauces();
  }
  function tapSauce(idx, button) {
    if (orderLocked || screens.game.classList.contains('active') === false) return;
    if (currentOrder.includes(idx) && !selected.has(idx)) {
      selected.add(idx); playTone('win'); button.classList.add('correct'); updateNeeded();
      $('order-hint').textContent = selected.size === currentOrder.length ? 'ORDER COMPLETE!' : 'NICE — ONE MORE';
      $('live-region').textContent = `${sauces[idx].name} added`;
      if (selected.size === currentOrder.length) completeOrder();
    } else {
      playTone('wrong'); button.classList.remove('wrong'); void button.offsetWidth; button.classList.add('wrong');
      $('order-card').classList.remove('shake'); void $('order-card').offsetWidth; $('order-card').classList.add('shake');
      timePenalty += 1.5; secondsLeft = Math.max(0, secondsLeft - 1.5); score = Math.max(0, score - 10); streak = 0; updateScore();
      $('order-hint').textContent = 'OOPS! WRONG SAUCE  ·  −10 PTS'; $('live-region').textContent = 'Wrong sauce. Ten points lost.';
      if (secondsLeft <= 0) finishGame();
    }
  }
  function completeOrder() {
    orderLocked = true; orders++; streak++;
    const points = 100 + (mode === 'hard' ? Math.min(streak - 1, 10) * 25 : 0); timePenalty = Math.max(0, timePenalty - .35);
    score += points; updateScore(); playTone('complete');
    $('order-hint').textContent = `+${points} POINTS${mode === 'hard' && streak > 1 ? `  ·  ${streak}× COMBO` : ''}`;
    $('live-region').textContent = `Order complete. ${points} points.`;
    $('rush-toast').textContent = mode === 'hard' && streak > 1 ? `${streak}× COMBO! +${points} PTS` : `NICE! +${points} POINTS`;
    $('rush-toast').classList.add('show');
    setTimeout(() => {
      $('rush-toast').classList.remove('show');
      if (!screens.game.classList.contains('active')) return;
      if (mode === 'hard') shuffleButtons();
      newOrder();
    }, 560);
  }
  function updateScore() {
    $('score-value').textContent = String(score).padStart(3, '0');
    $('orders-value').innerHTML = `ORDERS <b>${orders}</b>`;
  }
  function updateClock() {
    if (!screens.game.classList.contains('active')) return;
    secondsLeft = Math.max(0, modes[mode].time - (performance.now() - startedAt) / 1000 - timePenalty);
    // Wrong taps take an additional 1.5 seconds from the clock.
    const text = Math.max(0, secondsLeft).toFixed(1).split('.');
    $('timer-value').innerHTML = `${text[0]}<span>.${text[1]}</span>`;
    $('timer-fill').style.width = `${Math.max(0, secondsLeft / modes[mode].time * 100)}%`;
    $('timer-block').classList.toggle('warning', secondsLeft < 7);
    if (secondsLeft <= 0) { finishGame(); return; }
    timerFrame = requestAnimationFrame(updateClock);
  }
  function startGame() {
    mode = document.querySelector('.difficulty-card.selected').dataset.mode;
    score = 0; orders = 0; streak = 0; selected = new Set(); secondsLeft = modes[mode].time; timePenalty = 0; orderLocked = false; buttonOrder = sauces.map((_, i) => i);
    $('game-mode-label').textContent = `${mode.toUpperCase()} SHIFT`;
    $('timer-value').innerHTML = `${modes[mode].time}<span>.0</span>`; $('timer-fill').style.width = '100%';
    $('timer-block').classList.remove('warning'); updateScore();
    renderSauces(); newOrder(); showScreen('game'); startedAt = performance.now(); cancelAnimationFrame(timerFrame); timerFrame = requestAnimationFrame(updateClock);
    $('live-region').textContent = `${mode} game started`;
  }
  function finishGame() {
    cancelAnimationFrame(timerFrame); secondsLeft = 0; orderLocked = true;
    const best = Math.max(readBest(), score);
    try { localStorage.setItem(bestKey, String(best)); } catch (_) { /* local score storage may be unavailable */ }
    const rank = score >= 1000 ? '6 SAUCES CHEF' : score >= 300 ? 'SAUCE PRO' : 'ROOKIE';
    $('final-score').textContent = String(score).padStart(3, '0'); $('best-score').textContent = String(best).padStart(3, '0');
    $('result-mode').textContent = mode.toUpperCase(); $('final-orders').textContent = orders; $('rank-name').textContent = rank;
    $('result-date').textContent = `${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase()} · SAUCE RUSH`;
    playTone('complete'); showScreen('end');
  }
  function makeResultImage() {
    const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8f0df'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#efdfa9'; ctx.beginPath(); ctx.arc(540, 320, 260, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c83f26'; ctx.beginPath(); ctx.arc(540, 280, 83, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3dd'; ctx.textAlign = 'center'; ctx.font = 'bold 86px Arial'; ctx.fillText('6', 540, 309);
    ctx.font = 'bold 21px Arial'; ctx.fillText('SAUCES', 540, 344);
    ctx.fillStyle = '#26241f'; ctx.font = 'bold 40px Arial'; ctx.fillText('SAUCE RUSH', 540, 470);
    ctx.fillStyle = '#9c8e77'; ctx.font = 'bold 22px Arial'; ctx.fillText('FINAL SCORE', 540, 548);
    ctx.fillStyle = '#c83f26'; ctx.font = 'bold 180px Arial'; ctx.fillText(String(score).padStart(3, '0'), 540, 718);
    ctx.fillStyle = '#fff9ed'; roundedRect(ctx, 115, 790, 850, 280, 28); ctx.fill();
    ctx.strokeStyle = '#e7d8bd'; ctx.lineWidth = 3; roundedRect(ctx, 115, 790, 850, 280, 28); ctx.stroke();
    const stats = [['BEST SCORE', String(readBest()).padStart(3, '0')], ['DIFFICULTY', mode.toUpperCase()], ['ORDERS', String(orders)]];
    stats.forEach((s, i) => { const x = 255 + i * 285; ctx.fillStyle = '#a1937d'; ctx.font = 'bold 19px Arial'; ctx.fillText(s[0], x, 865); ctx.fillStyle = '#40392f'; ctx.font = 'bold 35px Arial'; ctx.fillText(s[1], x, 922); });
    ctx.fillStyle = '#59745a'; ctx.font = 'bold 43px Arial'; ctx.fillText($('rank-name').textContent, 540, 1010);
    ctx.fillStyle = '#95866e'; ctx.font = '22px Arial'; ctx.fillText('THE KITCHEN IS ALWAYS OPEN.', 540, 1170);
    ctx.fillStyle = '#c83f26'; ctx.font = 'bold 26px Arial'; ctx.fillText('6SAUCES', 540, 1235);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }
  function roundedRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  async function shareResult() {
    const button = $('share-button'); button.disabled = true; button.querySelector('span').textContent = 'MAKING YOUR CARD...';
    try {
      const blob = await makeResultImage();
      const file = new File([blob], '6-sauces-result.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'My Sauce Rush result', text: `I scored ${score} on ${mode} in 6 SAUCES — Sauce Rush!` });
      else {
        const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = '6-sauces-result.png'; link.click(); URL.revokeObjectURL(link.href);
        if (navigator.share) await navigator.share({ title: 'My Sauce Rush result', text: `I scored ${score} on ${mode} in 6 SAUCES — Sauce Rush!` }).catch(() => {});
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        const text = `I scored ${score} on ${mode} in 6 SAUCES — Sauce Rush!`;
        if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
        button.querySelector('span').textContent = 'RESULT COPIED!'; setTimeout(() => { button.querySelector('span').textContent = 'SHARE RESULT'; }, 1500);
      }
    } finally { button.disabled = false; if (button.querySelector('span').textContent === 'MAKING YOUR CARD...') button.querySelector('span').textContent = 'SHARE RESULT'; }
  }

  document.querySelectorAll('.difficulty-card').forEach(card => card.addEventListener('click', () => {
    document.querySelectorAll('.difficulty-card').forEach(el => el.classList.remove('selected')); card.classList.add('selected');
  }));
  $('start-button').addEventListener('click', startGame);
  $('again-button').addEventListener('click', startGame);
  $('share-button').addEventListener('click', shareResult);
  $('quit-button').addEventListener('click', () => { cancelAnimationFrame(timerFrame); showScreen('start'); });
  $('sound-toggle').addEventListener('click', (e) => { soundOn = !soundOn; e.currentTarget.classList.toggle('off', !soundOn); e.currentTarget.setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on'); if (soundOn) playTone('tap'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && screens.game.classList.contains('active')) { startedAt = performance.now() - (modes[mode].time - secondsLeft - timePenalty) * 1000; cancelAnimationFrame(timerFrame); timerFrame = requestAnimationFrame(updateClock); } });
})();
