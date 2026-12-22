// ==========================================
// Steal Mihir's Chocolates - Core Game Logic
// ==========================================

// 1. Asset paths (mapped to the actual files in assets/)
const ASSET_PATHS = {
  mihi: {
    // 3 reactions: distracted on phone, suspicious/looking at table, catching Meghana
    // Using the original uploaded images as-is (no filters/processing).
    phone: 'assets/Mihi distracted (1).png',
    suspicious: 'assets/Mihi sus (1).png',
    caught: 'assets/Mihi Catching meghana (1).png',
  },
  meghna: {
    // 3 reactions: innocent, reaching/stealing, guilty/caught
    // White background made transparent; no filters or effects on the image.
    innocent: 'assets/megh_innocent.png',
    sneaky: 'assets/Megh_reaching.png',
    panic: 'assets/Megh_guilty.png',
  },
  choc: {
    wrapped: 'assets/choc_wrapped.png',
    plain: 'assets/choc_wrapped.png',
    spicy: 'assets/choc_spicy.png',
    nuts: 'assets/choc_nuts.png',
    raisin: 'assets/choc_raisin.png',
    toothpaste: 'assets/choc_toothpaste.png',
  },
  ui: {
    table: 'assets/table.png',
  },
};

const loadedImages = { mihi: {}, meghna: {}, choc: {}, ui: {} };

function preloadAssets() {
  for (const [group, states] of Object.entries(ASSET_PATHS)) {
    for (const [key, src] of Object.entries(states)) {
      const img = new Image();
      img.onload = () => {
        loadedImages[group][key] = src;
        if (group === 'mihi' && key === 'phone') renderMihi();
        if (group === 'meghna' && key === 'innocent') renderMeghna();
        if (group === 'ui' && key === 'table') {
          const tableEl = document.getElementById('table-surface');
          if (tableEl) {
            tableEl.style.backgroundImage = `url('${src}')`;
            tableEl.classList.add('has-img');
          }
        }
        if (group === 'choc' && state.chocolates.length) {
          state.chocolates.forEach(refreshChocolateCard);
        }
      };
      img.src = src;
    }
  }
}

// 2. Web Audio API Sound Synth (Zero external MP3s required!)
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playTone(freq, duration, type = 'sine', vol = 0.18, slideTo = null) {
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
    }
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playNoise(duration = 0.12, vol = 0.12, highpass = 1200) {
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;

    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();
  }

  crinkle() { this.playNoise(0.16, 0.15, 2200); }
  steal() {
    this.playTone(587, 0.08, 'triangle', 0.2, 880);
    setTimeout(() => this.playTone(880, 0.11, 'triangle', 0.2, 1174), 65);
  }
  warn() {
    this.playTone(740, 0.07, 'square', 0.11, 987);
    setTimeout(() => this.playTone(987, 0.11, 'square', 0.12), 75);
  }
  vineBoom() {
    // Classic meme sub-bass boom
    this.playTone(130, 0.55, 'sine', 0.45, 32);
    this.playTone(95, 0.35, 'triangle', 0.25, 28);
  }
  caught() {
    // Record scratch + Vine boom
    this.playNoise(0.14, 0.22, 1500);
    this.playTone(320, 0.12, 'sawtooth', 0.18, 90);
    setTimeout(() => this.vineBoom(), 90);
  }
  sneeze() {
    this.playTone(420, 0.09, 'sine', 0.16, 780);
    setTimeout(() => this.playNoise(0.32, 0.3, 750), 95);
  }
  cough() {
    this.playNoise(0.12, 0.2, 600);
    setTimeout(() => this.playNoise(0.16, 0.24, 500), 150);
  }
  ew() {
    // Sad meme "wah-wah-waaah"
    this.playTone(311, 0.16, 'sawtooth', 0.12, 293);
    setTimeout(() => this.playTone(277, 0.18, 'sawtooth', 0.12, 261), 170);
    setTimeout(() => this.playTone(246, 0.35, 'sawtooth', 0.13, 185), 350);
  }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.2), i * 95);
    });
  }
}

const sfx = new SoundFX();

// 3. CUSTOM TEXT / DIALOGUE - EDIT THIS BLOCK TO WRITE YOUR OWN LINES
// Every placeholder {{...}} below maps to one spot in the game.
const COPY = {
  // {{MIHIR_PHONE}} - Mihir's speech bubble while distracted on his phone (add as many lines as you like)
  mihirPhone: ['Doomscrolling on X'],
  // {{MIHIR_SUSPICIOUS}} - Mihir's speech bubble when he gets suspicious
  mihirSuspicious: ['Hmm.....'],
  // {{MIHIR_LOOKING}} - Mihir's speech bubble when he looks at the table (before catching her)
  mihirLooking: 'Hmm.....',
  // {{MIHIR_CAUGHT}} - Mihir's speech bubble only when he actually catches Meghana
  mihirCaught: 'NAHH MEGHANA, I SAW THAT!!!',

  // {{MEGHNA_IDLE}} - Meghana's status when nothing is happening
  meghnaIdle: 'Imma steal all of them',
  // {{MEGHNA_STEALING}} - Meghana's status while holding/stealing a chocolate
  meghnaStealing: "Hehe! I'm so close",
  // {{MEGHNA_PLAIN}} - Meghana's status after stealing a plain chocolate
  meghnaPlain: 'Yum! he is so cooked',
  // {{MEGHNA_RESET}} - Meghana's status after being caught and resetting
  meghnaReset: 'Acting innocent again... 😇',
  // {{MEGHNA_CAUGHT}} - Meghana's status when caught
  meghnaCaught: 'Oh Shoot!! you got me!',
  // {{FLOAT_STOLEN}} - Floating popup when stealing a plain chocolate (points inserted via {pts})
  floatStolen: '+{pts}! 🍫',

  // {{HAZARD_BEAT_1}}, {{HAZARD_BEAT_2}}, {{HAZARD_BEAT_3}} - Panic countdown captions
  hazardBeat1: 'OH NO....',
  hazardBeat2: 'NOO....',
  hazardBeat3: 'NOOOO!!!!!!',
  // {{HAZARD_PANIC_SPICY}}, {{HAZARD_PANIC_NUTS}}, {{HAZARD_PANIC_RAISIN}}, {{HAZARD_PANIC_TOOTHPASTE}}
  // - First panic line when Meghana realizes which modifier she grabbed
  hazardPanic: {
    spicy: 'Oh shit, it is spicy!!',
    nuts: 'Oh no no, peanuts!!',
    raisin: 'Oh shit, raisins?!',
    toothpaste: 'Oh no no, is this toothpaste?!',
  },
  // {{HAZARD_SPICY_REACTION}}, {{HAZARD_NUTS_REACTION}}, {{HAZARD_RAISIN_REACTION}}, {{HAZARD_TOOTHPASTE_REACTION}}
  // - Meghana's status when the modifier's effect hits (e.g. sneeze/cough)
  hazardReaction: {
    spicy: 'Ouch! my mouth',
    nuts: 'Aw man! Im allergic to peanuts',
    raisin: 'Ew, what is this?!',
    toothpaste: 'Why is this chocolate minty, Is this toothpaste?!!',
  },
  // {{CAUGHT_COUGH_QUOTE}} - Stamp quote when caught coughing from spicy chocolate
  caughtCoughQuote: "THATS MINE!! I could see you from a mile away!",
  // {{CAUGHT_QUOTE}} - Stamp quote when caught stealing (empty = no quote shown)
  caughtQuotes: ["THATS MINE!! I could see you from a mile away!"],

  // {{TITLE}} / {{SUBTITLE}} / {{RULE_1}} / {{RULE_2}} / {{RULE_3}} - Title screen
  title: 'Steal Mihir\'s Chocolates',
  subtitle: 'Mihir is distracted. Meghana has to steal chocolates from the table without getting caught.',
  rule1: 'Hold to steal — Press and hold a wrapped chocolate to grab it. Release before Mihir looks up.',
  rule2: 'Mystery wrappers — Every chocolate looks the same until Meghana steals it.',
  rule3: 'Modifiers can expose you — Spicy, nuts, raisins, or toothpaste cause a reaction after a short countdown, and Mihir catches Meghana.',

  // {{ROUND_CLEAR_MSG}} / {{ROUND_DONE_TITLE}} / {{ROUND_CLEARED_TITLE}} / {{TIME_UP_TITLE}} - Round overlays
  roundClearMsg: 'Mihir suspects nothing. Next round he checks faster.',
  roundDoneTitle: 'Round {round} Done! 😎',
  roundClearedTitle: 'Round {round} Cleared! 😎',
  timeUpTitle: 'Time\'s Up! Round {round} Over ⏱️',

  // {{WIN_TITLE}} / {{WIN_MSG}} / {{LOSE_TITLE}} / {{LOSE_MSG}} - End screen
  winTitle: 'Heist Complete',
  winMsg: 'Mihir has no idea where his chocolates went.',
  loseTitle: 'Caught in 4K',
  loseMsg: 'Mihir caught Meghana and locked the chocolate drawer.',
  // {{RANK_1}} .. {{RANK_4}} - Rank labels based on score
  rankLow: 'Amateur Snack Thief',
  rankMid: 'Foil-Crinkling Menace 🎁',
  rankHigh: 'Sneaky Sibling Energy 😈',
  rankTop: 'Certified Chocolate Gremlin 🍫👑',
};

function applyCopyToUI() {
  const set = (id, text) => { const node = document.getElementById(id); if (node) node.textContent = text; };
  set('title', COPY.title);
  const titleScreen = el.screenTitle.querySelector('.modal-card');
  titleScreen.querySelector('h1').textContent = COPY.title;
  titleScreen.querySelector('.subtitle').textContent = COPY.subtitle;
  const rules = titleScreen.querySelectorAll('.rules-list li');
  [COPY.rule1, COPY.rule2, COPY.rule3].forEach((t, i) => { if (rules[i]) rules[i].textContent = t; });
  set('round-clear-msg', COPY.roundClearMsg);
  set('meghna-status', COPY.meghnaIdle);
  set('mihi-bubble-text', COPY.mihirPhone[0]);
}

const CHOC_TYPES = {
  plain:      { icon: '🍫', label: 'Plain Chocolate', pts: 100, good: true },
  spicy:      { icon: '🌶️', label: 'Spicy Chocolate', pts: 0, good: false },
  nuts:       { icon: '🥜', label: 'Chocolate with Nuts', pts: 0, good: false },
  raisin:     { icon: '🍇', label: 'Raisin Chocolate', pts: 0, good: false },
  toothpaste: { icon: '🪥', label: 'Toothpaste Chocolate', pts: 0, good: false },
};

const ROUND_DURATION_SEC = 10;

const ROUNDS = [
  { items: ['plain', 'plain', 'plain', 'spicy', 'nuts'], minMs: 450, maxMs: 2100 },
  { items: ['plain', 'plain', 'plain', 'spicy', 'nuts', 'toothpaste'], minMs: 350, maxMs: 1800 },
  { items: ['plain', 'plain', 'spicy', 'nuts', 'raisin', 'toothpaste'], minMs: 280, maxMs: 1500 },
];

// 4. Game State
const state = {
  running: false,
  paused: false,
  round: 0,
  timeLeft: ROUND_DURATION_SEC,
  score: 0,
  hearts: 3,
  stolenTotal: 0,
  mihiState: 'phone', // 'phone' | 'suspicious' | 'looking'
  meghnaState: 'innocent', // 'innocent' | 'sneaky' | 'panic'
  meghnaFx: '', // '' | 'spicy' | 'allergy' | 'raisin' | 'caught'
  coughingUntil: 0,
  chocolates: [],
  activeStealId: null,
  mihiTimer: null,
  caughtSeq: 0,
  lastFrame: 0,
};

// DOM Refs
const el = {
  hud: document.getElementById('hud'),
  round: document.getElementById('hud-round'),
  score: document.getElementById('hud-score'),
  time: document.getElementById('hud-time'),
  left: document.getElementById('hud-left'),
  hearts: document.getElementById('hud-hearts'),
  stage: document.getElementById('stage'),
  mihiBubble: document.getElementById('mihi-bubble'),
  mihiBubbleText: document.getElementById('mihi-bubble-text'),
  mihiWrap: document.getElementById('mihi-avatar-wrap'),
  mihiImg: document.getElementById('mihi-img'),
  mihiFallback: document.getElementById('mihi-fallback'),
  mihiEmoji: document.getElementById('mihi-emoji'),
  meghnaWrap: document.getElementById('meghna-avatar-wrap'),
  meghnaImg: document.getElementById('meghna-img'),
  meghnaFallback: document.getElementById('meghna-fallback'),
  meghnaEmoji: document.getElementById('meghna-emoji'),
  meghnaFx: document.getElementById('meghna-fx'),
  meghnaStatus: document.getElementById('meghna-status'),
  grid: document.getElementById('chocolates-grid'),
  floating: document.getElementById('floating-layer'),
  caughtStamp: document.getElementById('caught-stamp'),
  caughtQuote: document.getElementById('caught-quote'),
  hazardCountdown: document.getElementById('hazard-countdown'),
  stolenZoom: document.getElementById('stolen-zoom'),
  zoomBase: document.getElementById('zoom-base'),
  zoomMod: document.getElementById('zoom-mod'),
  zoomCaption: document.getElementById('zoom-caption'),
  screenTitle: document.getElementById('screen-title'),
  screenRound: document.getElementById('screen-round'),
  screenEnd: document.getElementById('screen-end'),
};

// 5. Rendering Helpers
function renderMihi() {
  // 3 reactions: phone (distracted), suspicious (suspicious/looking at table), caught (catching Meghana)
  const key =
    state.mihiState === 'caught' ? 'caught' :
    state.mihiState === 'looking' ? 'suspicious' :
    state.mihiState; // 'phone' | 'suspicious'
  const imgSrc = loadedImages.mihi[key];
  if (imgSrc) {
    el.mihiImg.src = imgSrc;
    el.mihiImg.classList.remove('hidden');
    el.mihiFallback.classList.add('hidden');
  } else {
    el.mihiImg.classList.add('hidden');
    el.mihiFallback.classList.remove('hidden');
    el.mihiEmoji.textContent =
      state.mihiState === 'phone' ? '📱😌' :
      state.mihiState === 'suspicious' ? '🤨👀' :
      state.mihiState === 'looking' ? '👀' : '😡👉';
  }

  el.mihiWrap.className = `avatar-wrap state-${state.mihiState}`;
  el.mihiBubble.className = 'speech-bubble' +
    (state.mihiState === 'suspicious' ? ' warn' : (state.mihiState === 'looking' || state.mihiState === 'caught') ? ' danger' : '');
}

function renderMeghna() {
  const imgSrc = loadedImages.meghna[state.meghnaState];
  if (imgSrc) {
    el.meghnaImg.src = imgSrc;
    el.meghnaImg.classList.remove('hidden');
    el.meghnaFallback.classList.add('hidden');
  } else {
    el.meghnaImg.classList.add('hidden');
    el.meghnaFallback.classList.remove('hidden');
    const emojiMap = {
      innocent: '😇',
      sneaky: '😈',
      panic: state.meghnaFx === 'spicy' ? '🥵' : state.meghnaFx === 'allergy' ? '🤧' : state.meghnaFx === 'raisin' ? '🤢' : '😱',
    };
    el.meghnaEmoji.textContent = emojiMap[state.meghnaState] || '😇';
  }

  el.meghnaWrap.className = 'avatar-wrap' + (state.meghnaFx ? ` fx-${state.meghnaFx}` : '');
  el.meghnaFx.textContent =
    state.meghnaFx === 'spicy' ? '🔥' :
    state.meghnaFx === 'allergy' ? '🤧' :
    state.meghnaFx === 'raisin' ? '🤢' : '';
}

function updateHUD() {
  el.round.textContent = `${state.round + 1} / ${ROUNDS.length}`;
  el.score.textContent = state.score;
  el.time.textContent = `${Math.max(0, state.timeLeft).toFixed(1)}s`;
  const remainingGood = state.chocolates.filter(c => !c.stolen && CHOC_TYPES[c.type].good).length;
  el.left.textContent = remainingGood;
  el.hearts.textContent = '❤️'.repeat(Math.max(0, state.hearts)) + '🖤'.repeat(Math.max(0, 3 - state.hearts));
}

function spawnFloat(text, color = '#ffd166', targetEl = null) {
  const div = document.createElement('div');
  div.className = 'float-text';
  div.textContent = text;
  div.style.color = color;

  const stageRect = el.floating.getBoundingClientRect();
  if (targetEl) {
    const r = targetEl.getBoundingClientRect();
    div.style.left = `${r.left - stageRect.left + r.width / 2}px`;
    div.style.top = `${r.top - stageRect.top}px`;
  } else {
    div.style.left = '50%';
    div.style.top = '45%';
  }
  el.floating.appendChild(div);
  setTimeout(() => div.remove(), 1000);
}

// 6. Round Setup & Chocolate Cards
function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startRound(roundIndex) {
  state.round = roundIndex;
  state.timeLeft = ROUND_DURATION_SEC;
  state.paused = false;
  state.activeStealId = null;
  state.coughingUntil = 0;
  state.caughtSeq++;
  el.mihiBubble.classList.remove('dialogue-blur');
  el.meghnaStatus.classList.remove('dialogue-blur');
  el.caughtStamp.classList.add('hidden');
  el.stage.classList.remove('shake');
  setMeghna('innocent', '', COPY.meghnaIdle);

  const cfg = ROUNDS[roundIndex];
  const types = shuffle(cfg.items);

  state.chocolates = types.map((type, id) => ({
    id,
    type,
    wrapped: true,
    progress: 0, // 0..100
    stolen: false,
    el: null,
  }));

  renderChocolates();
  updateHUD();
  scheduleMihiPhone();
}

function renderChocolates() {
  el.grid.innerHTML = '';
  state.chocolates.forEach(choc => {
    const card = document.createElement('div');
    card.className = 'choc-card' + (choc.wrapped ? ' wrapped' : '') + (choc.stolen ? ' stolen' : '');
    const info = CHOC_TYPES[choc.type];

    const icon = choc.wrapped ? '🎁' : info.icon;
    const imgKey = choc.wrapped ? 'wrapped' : choc.type;
    const imgSrc = loadedImages.choc[imgKey];

    card.innerHTML = `
      <img class="choc-img ${imgSrc ? '' : 'hidden'}" src="${imgSrc || ''}" alt="" />
      <div class="choc-icon ${imgSrc ? 'hidden' : ''}">${icon}</div>
      <div class="choc-progress-track"><div class="choc-progress-fill" style="width:${choc.progress}%"></div></div>
    `;

    card.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      beginSteal(choc.id);
    });

    choc.el = card;
    el.grid.appendChild(card);
  });
}

function refreshChocolateCard(choc) {
  if (!choc.el) return;
  const info = CHOC_TYPES[choc.type];
  choc.el.className = 'choc-card' +
    (choc.wrapped ? ' wrapped' : '') +
    (choc.stolen ? ' stolen' : '') +
    (state.activeStealId === choc.id ? ' stealing' : '');

  const imgKey = choc.wrapped ? 'wrapped' : choc.type;
  const imgSrc = loadedImages.choc[imgKey];
  const imgEl = choc.el.querySelector('.choc-img');
  const iconEl = choc.el.querySelector('.choc-icon');

  if (imgSrc) {
    imgEl.src = imgSrc;
    imgEl.classList.remove('hidden');
    iconEl.classList.add('hidden');
  } else {
    imgEl.classList.add('hidden');
    iconEl.classList.remove('hidden');
    iconEl.textContent = choc.wrapped ? '🎁' : info.icon;
  }
  choc.el.querySelector('.choc-progress-fill').style.width = `${choc.progress}%`;
}

// 7. Mihi State Machine (Pure Random Luck & Adrenaline!)
function randBetween(min, max) {
  return min + Math.random() * (max - min);
}

function scheduleMihiPhone() {
  clearTimeout(state.mihiTimer);
  if (!state.running || state.paused) return;

  state.mihiState = 'phone'; // distracted on phone
  el.mihiBubbleText.textContent = COPY.mihirPhone[Math.floor(Math.random() * COPY.mihirPhone.length)];
  renderMihi();

  const cfg = ROUNDS[state.round];
  const wait = randBetween(cfg.minMs, cfg.maxMs);
  state.mihiTimer = setTimeout(() => {
    // Snappy and unpredictable: suspicious, fake-out, or instant look-up
    const roll = Math.random();
    if (roll < 0.5) {
      enterSuspicious();
    } else if (roll < 0.65) {
      // Quick fake-out: a tiny twitch, then straight back to phone
      enterSuspicious(true);
    } else {
      enterLooking();
    }
  }, wait);
}

function enterSuspicious(fakeOut = false) {
  clearTimeout(state.mihiTimer);
  if (!state.running || state.paused) return;

  state.mihiState = 'suspicious'; // suspicious / about to check
  el.mihiBubbleText.textContent = COPY.mihirSuspicious[Math.floor(Math.random() * COPY.mihirSuspicious.length)];
  renderMihi();
  if (!fakeOut) sfx.warn();

  const cfg = ROUNDS[state.round];
  // Short, jittery timing so it's hard to predict
  const wait = fakeOut
    ? randBetween(140, 280)
    : randBetween(cfg.minMs * 0.4, cfg.maxMs * 0.55);

  state.mihiTimer = setTimeout(() => {
    if (fakeOut) {
      scheduleMihiPhone();
    } else if (Math.random() < 0.7) {
      enterLooking();
    } else {
      scheduleMihiPhone();
    }
  }, wait);
}

function enterLooking() {
  clearTimeout(state.mihiTimer);
  if (!state.running || state.paused) return;

  state.mihiState = 'looking'; // actively looking at the table (uses suspicious reaction image)
  el.mihiBubbleText.textContent = COPY.mihirLooking;
  renderMihi();

  // Check immediately if Meghna is touching a chocolate or coughing
  if (checkCaught()) return;

  // Sometimes a quick glance, sometimes a longer scan
  const wait = Math.random() < 0.45 ? randBetween(360, 650) : randBetween(700, 1200);
  state.mihiTimer = setTimeout(() => {
    // Occasionally double-check right after looking away
    if (Math.random() < 0.18) {
      enterLooking();
    } else {
      scheduleMihiPhone();
    }
  }, wait);
}

function checkCaught(reason = null) {
  if (!state.running || state.paused) return false;
  const isCoughing = performance.now() < state.coughingUntil;
  const isStealing = state.activeStealId !== null;

  if (state.mihiState === 'looking' && (isStealing || isCoughing)) {
    const msg = reason || (isCoughing ? COPY.caughtCoughQuote : COPY.caughtQuotes[Math.floor(Math.random() * COPY.caughtQuotes.length)]);
    triggerCaught(msg);
    return true;
  }
  return false;
}

// 8. Stealing & Reactions
function setMeghna(charState, fx, statusText) {
  state.meghnaState = charState;
  state.meghnaFx = fx;
  el.meghnaStatus.textContent = statusText;
  renderMeghna();
}

let zoomHideTimer = null;

function showStolenZoom(type, durationMs = 0) {
  clearTimeout(zoomHideTimer);
  const baseSrc = loadedImages.choc.plain || loadedImages.choc.wrapped || '';
  if (baseSrc) {
    el.zoomBase.src = baseSrc;
  }

  if (type !== 'plain' && loadedImages.choc[type]) {
    el.zoomMod.src = loadedImages.choc[type];
    el.zoomMod.classList.remove('hidden');
  } else {
    el.zoomMod.classList.add('hidden');
  }

  el.zoomCaption.textContent = CHOC_TYPES[type]?.label || 'Chocolate';
  el.stolenZoom.classList.remove('hidden');
  // Restart zoom animation
  el.stolenZoom.style.animation = 'none';
  void el.stolenZoom.offsetWidth;
  el.stolenZoom.style.animation = '';

  if (durationMs > 0) {
    zoomHideTimer = setTimeout(() => {
      el.stolenZoom.classList.add('hidden');
    }, durationMs);
  }
}

function hideStolenZoom() {
  clearTimeout(zoomHideTimer);
  el.stolenZoom.classList.add('hidden');
}

function beginSteal(id) {
  if (!state.running || state.paused) return;
  const choc = state.chocolates[id];
  if (!choc || choc.stolen) return;

  state.activeStealId = id;
  choc.tensionStage = 0;
  refreshChocolateCard(choc);
  setMeghna('sneaky', '', COPY.meghnaStealing);
  sfx.crinkle();

  if (state.mihiState === 'looking') {
    checkCaught();
  }
}

function stopSteal() {
  if (state.activeStealId === null) return;
  const choc = state.chocolates[state.activeStealId];
  state.activeStealId = null;
  if (choc) refreshChocolateCard(choc);

  if (!state.paused && performance.now() >= state.coughingUntil) {
    setMeghna('innocent', '', COPY.meghnaIdle);
  }
}

window.addEventListener('pointerup', stopSteal);
window.addEventListener('pointercancel', stopSteal);

function completeSteal(choc) {
  choc.stolen = true;
  choc.wrapped = false;
  choc.progress = 100;
  state.activeStealId = null;
  refreshChocolateCard(choc);

  if (choc.type === 'plain') {
    const pts = 100;
    state.score += pts;
    state.stolenTotal++;
    state.paused = true;
    clearTimeout(state.mihiTimer);
    sfx.steal();
    showStolenZoom('plain', 0);
    spawnFloat(COPY.floatStolen.replace('{pts}', pts), '#2ec4b6', choc.el);
    setMeghna('innocent', '', COPY.meghnaPlain);
    updateHUD();

    setTimeout(() => {
      hideStolenZoom();
      if (!state.running) return;
      const remainingGood = state.chocolates.filter(c => !c.stolen && CHOC_TYPES[c.type].good).length;
      if (remainingGood <= 0) {
        checkRoundComplete();
        return;
      }
      state.paused = false;
      scheduleMihiPhone();
    }, 3500);
    return;
  }

  // Spicy, Nuts, Raisins, or Toothpaste = 2-beat comedic realization -> Caught!
  state.paused = true;
  clearTimeout(state.mihiTimer);
  sfx.playTone(300, 0.18, 'sine', 0.14, 220); // "uh oh" beat

  const hazards = {
    spicy: {
      float1: '🌶️',
      color: '#ff9f1c',
      fx: 'spicy',
      float2: '🔥',
      sound: () => sfx.cough(),
    },
    nuts: {
      float1: '🥜',
      color: '#ff9f1c',
      fx: 'allergy',
      float2: '🤧',
      sound: () => sfx.sneeze(),
    },
    raisin: {
      float1: '🍇',
      color: '#80ed99',
      fx: 'raisin',
      float2: '🤢',
      sound: () => sfx.ew(),
    },
    toothpaste: {
      float1: '🪥',
      color: '#a8dadc',
      fx: 'raisin',
      float2: '🪥',
      sound: () => sfx.ew(),
    },
  };

  const h = hazards[choc.type];
  const stepMs = 1150;

  showStolenZoom(choc.type, 0);
  el.hazardCountdown.textContent = '3';
  el.hazardCountdown.classList.remove('hidden');
  setMeghna('panic', '', COPY.hazardPanic[choc.type] || COPY.hazardBeat1);
  spawnFloat(h.float1, h.color, choc.el);
  sfx.playTone(340, 0.12, 'sine', 0.14);

  setTimeout(() => {
    if (!state.running) return;
    el.hazardCountdown.textContent = '2';
    setMeghna('panic', '', COPY.hazardBeat2);
    sfx.playTone(420, 0.12, 'sine', 0.15);
  }, stepMs);

  setTimeout(() => {
    if (!state.running) return;
    el.hazardCountdown.textContent = '1';
    setMeghna('panic', '', COPY.hazardBeat3);
    sfx.playTone(520, 0.12, 'sine', 0.16);
  }, stepMs * 2);

  setTimeout(() => {
    el.hazardCountdown.classList.add('hidden');
    hideStolenZoom();
    if (!state.running) return;
    h.sound();
    spawnFloat(h.float2, '#ff006e', choc.el);
    setMeghna('panic', h.fx, COPY.hazardReaction[choc.type]);
    triggerCaught();
  }, stepMs * 3);
}

function triggerCaught(quote) {
  state.paused = true;
  state.activeStealId = null;
  hideStolenZoom();
  state.hearts--;
  state.mihiState = 'caught'; // use the "catching Meghana" reaction image
  clearTimeout(state.mihiTimer);
  renderMihi();

  // Show the dialogue clearly first so the player can read the reactions
  constStampQuote = quote || COPY.caughtQuotes[Math.floor(Math.random() * COPY.caughtQuotes.length)] || '';
  el.mihiBubbleText.textContent = COPY.mihirCaught;
  setMeghna('panic', 'caught', COPY.meghnaCaught);
  sfx.caught();
  updateHUD();

  const seq = ++state.caughtSeq;
  const DIALOGUE_BUFFER_MS = 900;

  // After the short buffer, blur the dialogue and slap on "CAUGHT IN 4K"
  setTimeout(() => {
    if (seq !== state.caughtSeq || !state.running) return;
    el.mihiBubble.classList.add('dialogue-blur');
    el.meghnaStatus.classList.add('dialogue-blur');
    el.stage.classList.add('shake');
    el.caughtQuote.textContent = constStampQuote;
    el.caughtQuote.classList.toggle('hidden', !constStampQuote);
    el.caughtStamp.classList.remove('hidden');
    // Restart stamp animation
    el.caughtStamp.style.animation = 'none';
    void el.caughtStamp.offsetWidth;
    el.caughtStamp.style.animation = '';
  }, DIALOGUE_BUFFER_MS);

  setTimeout(() => {
    if (seq !== state.caughtSeq || !state.running) return;
    el.stage.classList.remove('shake');
    el.caughtStamp.classList.add('hidden');
    el.mihiBubble.classList.remove('dialogue-blur');
    el.meghnaStatus.classList.remove('dialogue-blur');
    if (state.hearts <= 0) {
      endGame(false);
    } else {
      state.paused = false;
      setMeghna('innocent', '', COPY.meghnaReset);
      updateHUD();
      scheduleMihiPhone();
    }
  }, DIALOGUE_BUFFER_MS + 1500);
}

function finishRound(reasonTitle = null) {
  state.paused = true;
  state.activeStealId = null;
  clearTimeout(state.mihiTimer);
  sfx.win();

  if (state.round >= ROUNDS.length - 1) {
    endGame(true);
    return;
  }

  document.getElementById('round-clear-title').textContent = reasonTitle || COPY.roundDoneTitle.replace('{round}', state.round + 1);
  document.getElementById('round-score').textContent = state.score;
  document.getElementById('round-hearts').textContent = '❤️'.repeat(state.hearts);
  el.screenRound.classList.remove('hidden');
}

function checkRoundComplete() {
  const remainingGood = state.chocolates.filter(c => !c.stolen && CHOC_TYPES[c.type].good).length;
  if (remainingGood > 0) return;
  finishRound(COPY.roundClearedTitle.replace('{round}', state.round + 1));
}

function endGame(won) {
  state.running = false;
  state.paused = true;
  clearTimeout(state.mihiTimer);

  const title = document.getElementById('end-title');
  const rank = document.getElementById('end-rank');
  const msg = document.getElementById('end-msg');

  if (won) {
    title.textContent = COPY.winTitle;
    msg.textContent = COPY.winMsg;
  } else {
    title.textContent = COPY.loseTitle;
    msg.textContent = COPY.loseMsg;
  }

  let rankText = COPY.rankLow;
  if (state.score >= 850) rankText = COPY.rankTop;
  else if (state.score >= 450) rankText = COPY.rankHigh;
  else if (state.score >= 200) rankText = COPY.rankMid;

  rank.textContent = `Rank: ${rankText}`;
  document.getElementById('end-score').textContent = state.score;
  document.getElementById('end-stolen').textContent = state.stolenTotal;

  // Personal best (saved locally in the browser)
  const BEST_KEY = 'mihitown_personal_best';
  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) {}
  const isNewBest = state.score > best;
  if (isNewBest) {
    best = state.score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {}
  }
  document.getElementById('end-best').textContent = best;
  document.getElementById('end-best-badge').classList.toggle('hidden', !isNewBest);

  el.screenEnd.classList.remove('hidden');
}

// 9. Main Frame Loop (60fps smooth progress bars)
function loop(now) {
  const dt = Math.min(0.05, (now - state.lastFrame) / 1000);
  state.lastFrame = now;

  if (state.running && !state.paused) {
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    el.time.textContent = `${state.timeLeft.toFixed(1)}s`;
    if (state.timeLeft <= 0) {
      finishRound(COPY.timeUpTitle.replace('{round}', state.round + 1));
      requestAnimationFrame(loop);
      return;
    }

    if (state.activeStealId !== null) {
      if (state.mihiState === 'looking') {
        checkCaught();
      } else {
        const choc = state.chocolates[state.activeStealId];
        if (choc && !choc.stolen) {
          // Slow, tense hold so the player has to time it around Mihir's glances
          const speed = 48; // ~2.1s to claim from 0%
          choc.progress = Math.min(100, choc.progress + speed * dt);

          // Escalating tension cues as the bar fills
          const stage = choc.progress >= 80 ? 3 : choc.progress >= 50 ? 2 : choc.progress >= 25 ? 1 : 0;
          if (stage > (choc.tensionStage || 0)) {
            choc.tensionStage = stage;
            if (stage === 1 || stage === 2) sfx.crinkle();
            if (stage === 3) sfx.playTone(660, 0.09, 'sine', 0.1, 880);
          }

          refreshChocolateCard(choc);

          if (choc.progress >= 100) {
            completeSteal(choc);
          }
        }
      }
    }
  }

  requestAnimationFrame(loop);
}

// 10. Button Listeners & Boot
document.getElementById('btn-start').addEventListener('click', () => {
  sfx.ensureCtx();
  el.screenTitle.classList.add('hidden');
  el.hud.classList.remove('hidden');
  state.running = true;
  state.score = 0;
  state.hearts = 3;
  state.stolenTotal = 0;
  startRound(0);
});

document.getElementById('btn-next-round').addEventListener('click', () => {
  el.screenRound.classList.add('hidden');
  startRound(state.round + 1);
});

document.getElementById('btn-restart').addEventListener('click', () => {
  el.screenEnd.classList.add('hidden');
  state.running = true;
  state.score = 0;
  state.hearts = 3;
  state.stolenTotal = 0;
  startRound(0);
});

document.getElementById('btn-sound').addEventListener('click', (e) => {
  sfx.enabled = !sfx.enabled;
  e.target.textContent = sfx.enabled ? 'Sound: On' : 'Sound: Off';
});

applyCopyToUI();
preloadAssets();
state.lastFrame = performance.now();
requestAnimationFrame(loop);
