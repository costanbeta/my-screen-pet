(function () {
  // Only run on real HTML pages. Standalone SVG/XML/image documents (e.g. opening
  // a .svg file directly) have no <head>/<body>, which would break the script.
  if (document.contentType && document.contentType !== 'text/html') return;
  if (!document.head || !document.body) return;

  // Tear down any previous instance instead of bailing out. After the extension
  // is reloaded, background.js re-injects this file into every open tab — running
  // this cleanup lets the NEW pet list / code take over WITHOUT a manual page
  // reload. (Content scripts of the same extension share one isolated `window`,
  // so the prior instance's cleanup fn is reachable here.)
  if (typeof window.__smcCleanup === 'function') { try { window.__smcCleanup(); } catch (e) {} }

  // Track document-level listeners + timers so __smcCleanup can remove them.
  const teardown = [];
  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    teardown.push(() => { try { target.removeEventListener(type, fn, opts); } catch (e) {} });
  }

  const PETS = [
    { id: 'cat',       url: chrome.runtime.getURL('cat.svg'),    w: 150, h: 86,  label: '🐱 Cat',       loop: false },
    { id: 'chameleon', url: chrome.runtime.getURL('girgit.svg'), w: 150, h: 150, label: '🦎 Chameleon', loop: false },
    { id: 'crab',      url: chrome.runtime.getURL('crab.svg'),   w: 150, h: 96,  label: '🦀 Crab',      loop: false },
    { id: 'cat2',      url: chrome.runtime.getURL('cat2.svg'),       w: 130, h: 130, label: '🐱 Cat 2',     loop: false },
    { id: 'pigeonRun', url: chrome.runtime.getURL('pigeon-run.svg'), w: 130, h: 130, label: '🐦 Pigeon Run', loop: false },
    { id: 'tiger',     url: chrome.runtime.getURL('tiger.svg'),      w: 130, h: 130, label: '🐯 Tiger',      loop: false },
    { id: 'giraffe',   url: chrome.runtime.getURL('giraffe.svg'),    w: 130, h: 130, label: '🦒 Giraffe',    loop: false },
    { id: 'bee',       url: chrome.runtime.getURL('bee.svg'),        w: 130, h: 130, label: '🐝 Bee',        loop: false },
    { id: 'pigeon',    url: chrome.runtime.getURL('pigeon.svg'),     w: 120, h: 120, label: '🕊️ Pigeon',     loop: false },
    { id: 'dino',      url: chrome.runtime.getURL('dino.svg'),       w: 140, h: 140, label: '🦖 Dino',       loop: false },
    { id: 'dog',       url: chrome.runtime.getURL('dog.svg'),        w: 140, h: 140, label: '🐶 Dog',        loop: false },
    { id: 'goldfish',  url: chrome.runtime.getURL('goldfish.svg'),   w: 130, h: 130, label: '🐠 Goldfish',   loop: false },
    { id: 'jellyfish', url: chrome.runtime.getURL('jellyfish.svg'),  w: 130, h: 130, label: '🪼 Jellyfish',  loop: false },
    { id: 'butterfly', url: chrome.runtime.getURL('butterfly.svg'),  w: 150, h: 112, label: '🦋 Butterfly',  loop: false },
    { id: 'crab2',     url: chrome.runtime.getURL('crab2.svg'),      w: 130, h: 130, label: '🦀 Crab 2',     loop: false },
    { id: 'lobster',   url: chrome.runtime.getURL('lobster.svg'),    w: 150, h: 84,  label: '🦞 Lobster',    loop: false }
  ];

  // ── Per-pet sounds (synthesized, no audio files needed) ──────────────────────
  // Each note is [startFreq, durationSec] or [startFreq, durationSec, endFreq] (glide).
  const SOUNDS = {
    cat:       { type: 'sine',     vol: 0.16, notes: [[660, 0.13, 880], [880, 0.2, 520]] },          // "mee-ow"
    chameleon: { type: 'square',   vol: 0.10, notes: [[420, 0.07], [780, 0.07], [1150, 0.1]] },       // quirky blip
    crab:      { type: 'triangle', vol: 0.16, notes: [[200, 0.06], [175, 0.06], [150, 0.07]] },       // low clicks
    cat2:      { type: 'sine',     vol: 0.16, notes: [[820, 0.12, 1040], [1040, 0.18, 640]] },        // higher meow
    pigeonRun: { type: 'sine',     vol: 0.13, notes: [[520, 0.06], [430, 0.06], [520, 0.06], [430, 0.09]] }, // flutter
    tiger:     { type: 'sawtooth', vol: 0.20, notes: [[150, 0.45, 90]] },                             // growl
    giraffe:   { type: 'sine',     vol: 0.14, notes: [[330, 0.32, 300]] },                            // gentle hum
    bee:       { type: 'sawtooth', vol: 0.10, notes: [[210, 0.5]], vibrato: { rate: 28, depth: 18 } },// buzz
    pigeon:    { type: 'sine',     vol: 0.15, notes: [[380, 0.18, 330], [340, 0.22, 370]] },          // coo
    dino:      { type: 'sawtooth', vol: 0.22, notes: [[120, 0.5, 68]] },                              // roar
    dog:       { type: 'square',   vol: 0.16, notes: [[280, 0.09, 200], [230, 0.12, 170]] },          // woof-woof
    goldfish:  { type: 'sine',     vol: 0.11, notes: [[320, 0.05], [270, 0.05], [340, 0.06]] },       // bubbles
    jellyfish: { type: 'sine',     vol: 0.10, notes: [[720, 0.2, 940], [940, 0.22, 700]] },           // ethereal
    butterfly: { type: 'sine',     vol: 0.08, notes: [[940, 0.05], [1150, 0.05], [940, 0.05], [1150, 0.06]] }, // flutter
    crab2:     { type: 'triangle', vol: 0.16, notes: [[200, 0.06], [175, 0.06], [150, 0.07]] },       // clicks
    lobster:   { type: 'triangle', vol: 0.17, notes: [[170, 0.07], [150, 0.07], [128, 0.08]] }        // deeper clicks
  };

  let audioCtx = null;
  function getCtx() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (e) { return null; }
  }

  function playSound(pet) {
    const spec = pet && SOUNDS[pet.id];
    if (!spec) return;
    const ctx = getCtx();
    if (!ctx) return;
    const master = ctx.createGain();
    master.gain.value = spec.vol != null ? spec.vol : 0.15;
    master.connect(ctx.destination);

    let t = ctx.currentTime + 0.01;
    for (const note of spec.notes) {
      const [f0, dur, f1] = note;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = spec.type || 'sine';
      osc.frequency.setValueAtTime(f0, t);
      if (f1) osc.frequency.exponentialRampToValueAtTime(f1, t + dur); // glide
      // soft attack/decay envelope to avoid clicks
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(master);

      if (spec.vibrato) { // wobble for the bee
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = spec.vibrato.rate;
        lfoGain.gain.value = spec.vibrato.depth;
        lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
        lfo.start(t); lfo.stop(t + dur + 0.05);
      }
      osc.start(t); osc.stop(t + dur + 0.05);
      t += dur;
    }
  }

  // Only the focused/visible tab should make noise (avoids every tab blasting at once).
  function isFocusedTab() {
    return document.visibilityState === 'visible' && document.hasFocus();
  }

  // ── Styles ─────────────────────────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    #smc-root {
      all: initial !important;
      position: fixed !important;
      bottom: 0px !important;
      right: 100px !important;
      z-index: 2147483647 !important;
      cursor: grab !important;
      display: block !important;
      pointer-events: all !important;
      user-select: none !important;
      /* Limit layout/style recalc to this subtree so the pet's constant
         animation never forces the page to reflow. (No 'paint' — it would
         clip the tooltip that sits above the pet.) */
      contain: layout style !important;
    }
    #smc-img {
      display: block !important;
      filter: drop-shadow(0 3px 7px rgba(0,0,0,0.4)) !important;
      pointer-events: all !important;
      /* Promote the animated pet to its own GPU compositor layer so its
         per-frame repaints stay off the page's main layer. will-change alone
         creates the layer without setting a transform value, so it doesn't
         clash with the wipe-away keyframe animation. */
      will-change: transform !important;
      backface-visibility: hidden !important;
    }
    @keyframes smcWipe {
      0%   { transform: scale(1) rotate(0deg); opacity:1; }
      40%  { transform: scale(1.3) rotate(-10deg); opacity:1; }
      100% { transform: scale(0) rotate(20deg); opacity:0; }
    }
    #smc-root.smc-wiping #smc-img { animation: smcWipe 0.45s ease-in forwards !important; }
    .smc-heart {
      position: fixed !important; font-size: 22px !important;
      pointer-events: none !important; z-index: 2147483647 !important;
      animation: smcHeartUp 0.9s ease-out forwards !important;
    }
    @keyframes smcHeartUp {
      0%   { opacity:1; transform: translateY(0) scale(1); }
      100% { opacity:0; transform: translateY(-55px) scale(1.6); }
    }
    #smc-hint {
      position: absolute !important; bottom: 100% !important; left: 50% !important;
      transform: translateX(-50%) !important; margin-bottom: 4px !important;
      background: rgba(0,0,0,0.7) !important; color: #fff !important;
      font-family: Arial, sans-serif !important; font-size: 10px !important;
      padding: 3px 7px !important; border-radius: 5px !important;
      white-space: nowrap !important; pointer-events: none !important;
      opacity: 0 !important; transition: opacity 0.3s !important; display: block !important; z-index: 4 !important;
    }
    #smc-root:hover #smc-hint { opacity: 1 !important; }
  `;
  document.head.appendChild(style);

  // ── DOM ────────────────────────────────────────────────────────────────────
  const root = document.createElement('div');
  root.id = 'smc-root';

  const img = document.createElement('img');
  img.id = 'smc-img';

  const hint = document.createElement('div');
  hint.id = 'smc-hint';
  hint.textContent = 'Double-click to shoo';

  root.appendChild(hint);
  root.appendChild(img);
  document.documentElement.appendChild(root);

  // ── Flicker-free GIF loop trick ────────────────────────────────────────────
  // The ONLY reliable, flicker-free way to loop a GIF in Chrome:
  // Use a single <img> but clone-replace the element itself at loop end.
  // Cloning the node resets the GIF animation state in the browser engine
  // WITHOUT any blank frame — the new node loads from cache (already in memory)
  // so it appears instantly with no visual gap.

  let loopTimer = null;
  let currentPet = null;

  function resetGifByClone() {
    const clone = img.cloneNode(true);
    // Copy all inline styles
    clone.style.cssText = img.style.cssText;
    img.parentNode.replaceChild(clone, img);
    // Reassign the reference — crucial for event listeners to stay on the live element
    Object.defineProperty(img, 'parentNode', { get: () => clone.parentNode });
    // Re-attach click/dblclick to clone
    attachImgListeners(clone);
    // Schedule next reset
    if (currentPet) {
      loopTimer = setTimeout(() => resetGifByClone(), currentPet.duration);
    }
  }

  // We need a ref that stays valid after cloning
  let liveImg = img;

  function resetGif() {
    // Clone the img node — this resets GIF playback in Chrome's engine
    // without any src manipulation (= zero flicker)
    const parent = liveImg.parentNode;
    if (!parent) return;
    const clone = liveImg.cloneNode(false);
    clone.id = 'smc-img';
    clone.style.cssText = liveImg.style.cssText;
    clone.src = liveImg.src; // same src = served from cache, instant
    parent.replaceChild(clone, liveImg);
    liveImg = clone;
    attachImgListeners(liveImg);
    if (currentPet) {
      loopTimer = setTimeout(resetGif, currentPet.duration);
    }
  }

  function startLoop(pet) {
    if (loopTimer) { clearTimeout(loopTimer); loopTimer = null; }
    currentPet = pet;
    liveImg.style.setProperty('width',  pet.w + 'px', 'important');
    liveImg.style.setProperty('height', pet.h + 'px', 'important');
    liveImg.src = pet.url;
    // GIFs need the clone trick to re-loop flicker-free; SVGs animate natively (SMIL loops forever).
    if (pet.loop) loopTimer = setTimeout(resetGif, pet.duration);
  }

  function attachImgListeners(el) {
    el.addEventListener('dblclick', onDblClick);
    el.addEventListener('click', onSingleClick);
  }

  function showPet() {
    root.style.setProperty('display', 'block', 'important');
    if (currentPet) startLoop(currentPet);
  }

  function hidePet() {
    if (loopTimer) { clearTimeout(loopTimer); loopTimer = null; }
    root.style.setProperty('display', 'none', 'important');
  }

  // Resume on tab focus
  on(document, 'visibilitychange', () => {
    if (!document.hidden && currentPet && currentPet.loop) {
      if (loopTimer) clearTimeout(loopTimer);
      // Reset immediately on focus to restart the animation (GIFs only)
      resetGif();
    }
  });

  // ── Switch pet ─────────────────────────────────────────────────────────────
  let currentIdx = 0;

  function switchPet(idx) {
    currentIdx = idx;
    const pet = PETS[idx];
    root.style.setProperty('width',  pet.w + 'px', 'important');
    root.style.setProperty('height', pet.h + 'px', 'important');
    startLoop(pet);
    try { chrome.storage.local.set({ smcPet: idx }); } catch(e) {}
  }

  // ── Init from saved state ──────────────────────────────────────────────────
  attachImgListeners(liveImg);
  try {
    chrome.storage.local.get(['smcPet', 'smcHidden', 'smcPos', 'smcEnabled'], (r) => {
      const idx = (r && r.smcPet !== undefined) ? r.smcPet : 0;
      switchPet(idx);
      // Hidden if shooed away OR the master toggle is off.
      if (r && (r.smcHidden || r.smcEnabled === false)) root.style.setProperty('display', 'none', 'important');
      if (r && r.smcPos) {
        root.style.setProperty('left',   r.smcPos.x + 'px', 'important');
        root.style.setProperty('bottom', r.smcPos.y + 'px', 'important');
        root.style.setProperty('right',  'auto', 'important');
      }
    });
  } catch(e) { switchPet(0); }

  // ── Event handlers ─────────────────────────────────────────────────────────
  function onDblClick(e) {
    e.stopPropagation();
    playSound(currentPet); // the double-click is a user gesture, so audio is allowed
    root.classList.add('smc-wiping');
    if (loopTimer) { clearTimeout(loopTimer); loopTimer = null; }
    setTimeout(() => {
      root.style.setProperty('display', 'none', 'important');
      root.classList.remove('smc-wiping');
      try { chrome.storage.local.set({ smcHidden: true }); } catch(err) {}
    }, 450);
  }

  let clickTimer = null;
  function onSingleClick(e) {
    if (clickTimer) { clearTimeout(clickTimer); clickTimer = null; return; }
    clickTimer = setTimeout(() => {
      clickTimer = null;
      const h = document.createElement('div');
      h.className = 'smc-heart';
      h.textContent = '♥';
      h.style.cssText = `left:${e.clientX - 10}px;top:${e.clientY - 20}px;`;
      document.documentElement.appendChild(h);
      setTimeout(() => h.remove(), 950);
    }, 220);
  }

  // ── Drag ───────────────────────────────────────────────────────────────────
  let dragging = false, ox = 0, oy = 0;
  root.addEventListener('mousedown', (e) => {
    dragging = true;
    const r = root.getBoundingClientRect();
    ox = e.clientX - r.left; oy = e.clientY - r.top;
    root.style.setProperty('cursor', 'grabbing', 'important');
    e.preventDefault();
  });
  on(document, 'mousemove', (e) => {
    if (!dragging) return;
    const x = Math.max(0, Math.min(window.innerWidth  - root.offsetWidth,  e.clientX - ox));
    const y = Math.max(0, Math.min(window.innerHeight - root.offsetHeight, e.clientY - oy));
    root.style.setProperty('left',   x + 'px', 'important');
    root.style.setProperty('top',    y + 'px', 'important');
    root.style.setProperty('bottom', 'auto', 'important');
    root.style.setProperty('right',  'auto', 'important');
  });
  on(document, 'mouseup', () => {
    if (!dragging) return;
    dragging = false;
    root.style.setProperty('cursor', 'grab', 'important');
    try { chrome.storage.local.set({ smcPos: { x: parseInt(root.style.left)||0, y: parseInt(root.style.bottom)||0 }}); } catch(e) {}
  });

  // Expose cleanup so a future re-injection can remove this instance cleanly.
  window.__smcCleanup = function () {
    try { if (loopTimer) { clearTimeout(loopTimer); loopTimer = null; } } catch (e) {}
    teardown.forEach((fn) => fn());
    const r = document.getElementById('smc-root');
    if (r) r.remove();
  };

  // ── Cross-tab sync ─────────────────────────────────────────────────────────
  // Every open tab listens for shared-state changes, so showing/hiding/switching
  // the pet from the popup (or any tab) updates ALL tabs at once.
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.smcPet && changes.smcPet.newValue !== undefined && changes.smcPet.newValue !== currentIdx) {
        switchPet(changes.smcPet.newValue);
      }
      if (changes.smcHidden) {
        if (changes.smcHidden.newValue) hidePet();
        else showPet();
      }
      if (changes.smcEnabled) {
        if (changes.smcEnabled.newValue === false) hidePet();
        else showPet();
      }
    });
  } catch(e) {}

  // ── Messages from popup ────────────────────────────────────────────────────
  try {
    chrome.runtime.onMessage.addListener((msg) => {
      if (!msg) return;
      if (msg.action === 'showPet') {
        showPet();
        if (isFocusedTab()) playSound(currentPet);
        try { chrome.storage.local.set({ smcHidden: false }); } catch(e) {}
      }
      if (msg.action === 'switchPet') {
        showPet();
        switchPet(msg.idx);
        if (isFocusedTab()) playSound(PETS[msg.idx]);
        try { chrome.storage.local.set({ smcHidden: false }); } catch(e) {}
      }
      if (msg.action === 'setEnabled') {
        if (msg.enabled) showPet();
        else hidePet();
      }
    });
  } catch(e) {}

})();
