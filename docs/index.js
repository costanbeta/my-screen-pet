// ── Pet Configuration ────────────────────────────────────────
const PETS = [
  { id: 'cat',       url: 'assets/cat.svg',          w: 150, h: 86,  label: '🐱 Cat' },
  { id: 'chameleon', url: 'assets/girgit.svg',       w: 150, h: 150, label: '🦎 Chameleon' },
  { id: 'crab',      url: 'assets/crab.svg',         w: 150, h: 96,  label: '🦀 Crab' },
  { id: 'cat2',      url: 'assets/cat2.svg',         w: 130, h: 130, label: '🐱 Cat 2' },
  { id: 'pigeonRun', url: 'assets/pigeon-run.svg',   w: 130, h: 130, label: '🐦 Pigeon Run' },
  { id: 'tiger',     url: 'assets/tiger.svg',        w: 130, h: 130, label: '🐯 Tiger' },
  { id: 'giraffe',   url: 'assets/giraffe.svg',      w: 130, h: 130, label: '🦒 Giraffe' },
  { id: 'bee',       url: 'assets/bee.svg',          w: 130, h: 130, label: '🐝 Bee' },
  { id: 'pigeon',    url: 'assets/pigeon.svg',       w: 120, h: 120, label: '🕊️ Pigeon' },
  { id: 'dino',      url: 'assets/dino.svg',         w: 140, h: 140, label: '🦖 Dino' },
  { id: 'dog',       url: 'assets/dog.svg',          w: 140, h: 140, label: '🐶 Dog' },
  { id: 'goldfish',  url: 'assets/goldfish.svg',     w: 130, h: 130, label: '🐠 Goldfish' },
  { id: 'jellyfish', url: 'assets/jellyfish.svg',    w: 130, h: 130, label: '🪼 Jellyfish' },
  { id: 'butterfly', url: 'assets/butterfly.svg',    w: 150, h: 112, label: '🦋 Butterfly' },
  { id: 'crab2',     url: 'assets/crab2.svg',        w: 130, h: 130, label: '🦀 Crab 2' },
  { id: 'lobster',   url: 'assets/lobster.svg',      w: 150, h: 84,  label: '🦞 Lobster' }
];

// ── Synthesized Sound Specifications (Web Audio API) ─────────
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
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch (e) {
    return null;
  }
}

function playSound(petId) {
  const spec = SOUNDS[petId];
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
    if (f1) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    
    osc.connect(g);
    g.connect(master);

    if (spec.vibrato) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = spec.vibrato.rate;
      lfoGain.gain.value = spec.vibrato.depth;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    osc.start(t);
    osc.stop(t + dur + 0.05);
    t += dur;
  }
}

// ── Globals ──────────────────────────────────────────────────
let selectedPetId = PETS[0].id;
let activePetId = null;
let isCompanionActive = false;
let activePetElement = null;

// Drag and drop state
let isDragging = false;
let startX = 0, startY = 0;
let initialLeft = 0, initialTop = 0;
let dragThreshold = 5;
let hasMovedPastThreshold = false;

// Snap positions stored locally
let petPosition = { left: 'auto', top: 'auto', right: '100px', bottom: '20px' };

// ── DOM Nodes ────────────────────────────────────────────────
const popupPetGrid = document.getElementById('popupPetGrid');
const petsGallery = document.getElementById('petsGallery');
const enableToggle = document.getElementById('enableToggle');
const popupSimulator = document.querySelector('.popup-simulator');
const showBtn = document.getElementById('showBtn');
const mockupPet = document.getElementById('mockupPet');

// ── Initialize Simulated Extension Grid ──────────────────────
function initPopup() {
  popupPetGrid.innerHTML = '';
  PETS.forEach((pet) => {
    const card = document.createElement('div');
    card.className = `popup-card${pet.id === selectedPetId ? ' active' : ''}`;
    card.id = `popup-card-${pet.id}`;
    card.innerHTML = `
      <div class="thumb"><img src="${pet.url}" alt="${pet.label}"></div>
      <span>${pet.label}</span>
    `;
    card.addEventListener('click', () => {
      if (!enableToggle.checked) return;
      document.querySelectorAll('.popup-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      selectedPetId = pet.id;
      
      // Sync hero preview image too
      if (mockupPet) {
        mockupPet.querySelector('img').src = pet.url;
      }
      
      updateButtonText();
    });
    popupPetGrid.appendChild(card);
  });
}

// ── Initialize Main Page Gallery Grid ────────────────────────
function initGallery() {
  petsGallery.innerHTML = '';
  PETS.forEach((pet) => {
    const card = document.createElement('div');
    card.className = 'gallery-card';
    card.innerHTML = `
      <div class="img-container">
        <img src="${pet.url}" alt="${pet.label}">
      </div>
      <h4>${pet.label}</h4>
      <span class="size-info">${pet.w} x ${pet.h} px</span>
      <button class="gallery-spawn-btn" data-id="${pet.id}">Spawn Companion</button>
    `;
    
    // Quick Spawn button behavior
    card.querySelector('.gallery-spawn-btn').addEventListener('click', (e) => {
      e.preventDefault();
      selectedPetId = pet.id;
      
      // Update toggle and simulation status
      enableToggle.checked = true;
      popupSimulator.classList.remove('disabled');
      
      // Sync card classes in simulated popup
      document.querySelectorAll('.popup-card').forEach(c => c.classList.remove('active'));
      const simCard = document.getElementById(`popup-card-${pet.id}`);
      if (simCard) simCard.classList.add('active');
      
      // Sync hero preview
      if (mockupPet) mockupPet.querySelector('img').src = pet.url;
      
      // Spawn pet and scroll smoothly to simulation zone
      spawnPetOnPage(pet);
      document.getElementById('playground').scrollIntoView({ behavior: 'smooth' });
      playSound(pet.id);
    });
    
    petsGallery.appendChild(card);
  });
}

// ── Button Text Controller ──────────────────────────────────
function updateButtonText() {
  if (isCompanionActive) {
    if (activePetId === selectedPetId) {
      showBtn.textContent = '🐾 Shoo Pet';
    } else {
      showBtn.textContent = '🐾 Switch Pet';
    }
  } else {
    showBtn.textContent = '🐾 Show Pet on Website';
  }
}

// ── Spawning Logic ───────────────────────────────────────────
function spawnPetOnPage(petConfig) {
  // Clear any existing active pet
  if (activePetElement) {
    activePetElement.remove();
    activePetElement = null;
  }
  
  if (!enableToggle.checked) return;

  const root = document.createElement('div');
  root.className = 'website-pet-root';
  root.style.width = `${petConfig.w}px`;
  root.style.height = `${petConfig.h}px`;
  
  // Restore position values
  root.style.left = petPosition.left;
  root.style.top = petPosition.top;
  root.style.right = petPosition.right;
  root.style.bottom = petPosition.bottom;

  const hint = document.createElement('div');
  hint.className = 'website-pet-hint';
  hint.textContent = 'Double-click to shoo | Drag me!';
  
  const img = document.createElement('img');
  img.className = 'website-pet-img';
  img.src = petConfig.url;
  img.alt = petConfig.label;
  img.style.width = '100%';
  img.style.height = '100%';

  root.appendChild(hint);
  root.appendChild(img);
  document.body.appendChild(root);
  
  activePetElement = root;
  activePetId = petConfig.id;
  isCompanionActive = true;
  updateButtonText();

  // Face inwards towards website content
  if (petPosition.right !== 'auto') {
    img.style.transform = 'scaleX(-1)';
  } else {
    img.style.transform = 'scaleX(1)';
  }

  // Attach Interaction Events
  setupPetEvents(root, petConfig);
}

// ── Shoo / Dismiss Animation ────────────────────────────────
function shooActivePet(petConfig) {
  if (!activePetElement) return;
  playSound(petConfig.id);
  activePetElement.classList.add('wiping');
  
  setTimeout(() => {
    if (activePetElement) {
      activePetElement.remove();
      activePetElement = null;
    }
    activePetId = null;
    isCompanionActive = false;
    updateButtonText();
  }, 450);
}

// ── Interactive Events (Drag, Click, Double-click) ───────────
function setupPetEvents(petEl, petConfig) {
  // Drag handling
  const onMouseDown = (e) => {
    if (e.target.className === 'website-pet-hint') return;
    e.preventDefault();
    isDragging = true;
    hasMovedPastThreshold = false;
    
    const clientX = e.type.startsWith('touch') ? e.touches[0].clientX : e.clientX;
    const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;
    
    startX = clientX;
    startY = clientY;
    
    const rect = petEl.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
    
    // Clear right/bottom snapped properties while dragging
    petEl.style.right = 'auto';
    petEl.style.bottom = 'auto';
    petEl.style.left = `${initialLeft}px`;
    petEl.style.top = `${initialTop}px`;
    
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('touchmove', onMouseMove, { passive: false });
    window.addEventListener('touchend', onMouseUp);
  };

  const onMouseMove = (e) => {
    if (!isDragging) return;
    
    const clientX = e.type.startsWith('touch') ? e.touches[0].clientX : e.clientX;
    const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;
    
    const dx = clientX - startX;
    const dy = clientY - startY;
    
    if (Math.hypot(dx, dy) > dragThreshold) {
      hasMovedPastThreshold = true;
    }
    
    let newLeft = initialLeft + dx;
    let newTop = initialTop + dy;
    
    // Boundary check so it doesn't drag offscreen
    newLeft = Math.max(0, Math.min(window.innerWidth - petConfig.w, newLeft));
    newTop = Math.max(0, Math.min(window.innerHeight - petConfig.h, newTop));
    
    petEl.style.left = `${newLeft}px`;
    petEl.style.top = `${newTop}px`;
  };

  const onMouseUp = () => {
    isDragging = false;
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('touchmove', onMouseMove);
    window.removeEventListener('touchend', onMouseUp);
    
    if (hasMovedPastThreshold) {
      // Snap to nearest corner
      const rect = petEl.getBoundingClientRect();
      const snap = getSnapPosition(rect.left, rect.top, petConfig.w, petConfig.h);
      
      // Update global states
      petPosition = snap;
      
      // Apply snapping styles smoothly
      petEl.style.left = snap.left;
      petEl.style.top = snap.top;
      petEl.style.right = snap.right;
      petEl.style.bottom = snap.bottom;

      // Face inwards towards website content
      const imgEl = petEl.querySelector('.website-pet-img');
      if (imgEl) {
        if (snap.right !== 'auto') {
          imgEl.style.transform = 'scaleX(-1)';
        } else {
          imgEl.style.transform = 'scaleX(1)';
        }
      }
    }
  };

  // Attach mouse and touch handlers
  petEl.addEventListener('mousedown', onMouseDown);
  petEl.addEventListener('touchstart', onMouseDown, { passive: false });
  
  // Single-click for hearts
  let lastClickTime = 0;
  petEl.addEventListener('click', (e) => {
    if (hasMovedPastThreshold) return;
    
    const currentTime = new Date().getTime();
    const timeDiff = currentTime - lastClickTime;
    
    if (timeDiff < 300) {
      // It's a double click - handled by dblclick event
      return;
    }
    
    lastClickTime = currentTime;
    
    // Spawn floating heart
    spawnHeart(petEl);
  });

  // Double-click to shoo
  petEl.addEventListener('dblclick', () => {
    shooActivePet(petConfig);
  });
}

// ── Helper: Corner Snapping ──────────────────────────────────
function getSnapPosition(x, y, w, h) {
  const winW = window.innerWidth;
  const winH = window.innerHeight;
  
  const distTL = Math.hypot(x, y);
  const distTR = Math.hypot(winW - (x + w), y);
  const distBL = Math.hypot(x, winH - (y + h));
  const distBR = Math.hypot(winW - (x + w), winH - (y + h));
  
  const minDist = Math.min(distTL, distTR, distBL, distBR);
  
  if (minDist === distTL) return { left: '20px', top: '20px', right: 'auto', bottom: 'auto' };
  if (minDist === distTR) return { left: 'auto', top: '20px', right: '20px', bottom: 'auto' };
  if (minDist === distBL) return { left: '20px', top: 'auto', right: 'auto', bottom: '20px' };
  return { left: 'auto', top: 'auto', right: '20px', bottom: '20px' };
}

// ── Helper: Spawn Floating Hearts ────────────────────────────
function spawnHeart(petEl) {
  const heart = document.createElement('div');
  heart.className = 'website-heart';
  heart.textContent = '❤️';
  
  const rect = petEl.getBoundingClientRect();
  const randomOffsetX = (Math.random() - 0.5) * 40; // dispersion
  
  heart.style.left = `${rect.left + rect.width / 2 - 12 + randomOffsetX}px`;
  heart.style.top = `${rect.top - 10}px`;
  
  document.body.appendChild(heart);
  
  // Remove heart DOM node after transition finishes
  setTimeout(() => {
    heart.remove();
  }, 900);
}

// ── Control Panel Listeners ──────────────────────────────────
showBtn.addEventListener('click', () => {
  const pet = PETS.find(p => p.id === selectedPetId);
  if (!pet) return;
  
  if (isCompanionActive) {
    if (activePetId === selectedPetId) {
      shooActivePet(pet);
    } else {
      spawnPetOnPage(pet);
      playSound(pet.id);
    }
  } else {
    spawnPetOnPage(pet);
    playSound(pet.id);
  }
});

enableToggle.addEventListener('change', () => {
  if (enableToggle.checked) {
    popupSimulator.classList.remove('disabled');
    const pet = PETS.find(p => p.id === selectedPetId);
    if (pet) {
      spawnPetOnPage(pet);
    }
  } else {
    popupSimulator.classList.add('disabled');
    if (activePetElement) {
      activePetElement.remove();
      activePetElement = null;
    }
    activePetId = null;
    isCompanionActive = false;
    updateButtonText();
  }
});

// ── Document Loaded Init ─────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initPopup();
  initGallery();
  
  // Trigger preview sound of hero mockup companion if clicked
  if (mockupPet) {
    mockupPet.addEventListener('dblclick', () => {
      playSound(selectedPetId);
      const bubble = mockupPet.querySelector('.mockup-bubble');
      bubble.textContent = '🔊 Synthesized Sound played!';
      bubble.style.opacity = '1';
      setTimeout(() => {
        bubble.style.opacity = '0';
        bubble.textContent = 'Meow! Double-click me!';
      }, 2000);
    });
  }
});
