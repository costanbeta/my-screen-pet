let selectedIdx = 0;
let enabled = true;
const toggle = document.getElementById('enableToggle');

// Load saved pet + on/off state
chrome.storage.local.get(['smcPet', 'smcEnabled'], (r) => {
  if (r.smcPet !== undefined) selectedIdx = r.smcPet;
  enabled = r.smcEnabled !== false; // default ON
  toggle.checked = enabled;
  document.body.classList.toggle('off', !enabled);
  updateCards();
});

function updateCards() {
  document.querySelectorAll('.pet-card').forEach((c, i) => {
    c.classList.toggle('active', i === selectedIdx);
  });
}

// Broadcast a message to every open tab (instant, no page refresh)
function broadcast(msg) {
  chrome.tabs.query({}, (tabs) => {
    for (const t of tabs) {
      if (!t.id) continue;
      chrome.tabs.sendMessage(t.id, msg, () => chrome.runtime.lastError);
    }
  });
}

// Master on/off toggle
toggle.addEventListener('change', () => {
  enabled = toggle.checked;
  document.body.classList.toggle('off', !enabled);
  // Turning on also clears any "shooed" state so the pet reappears.
  chrome.storage.local.set(enabled ? { smcEnabled: true, smcHidden: false } : { smcEnabled: false });
  broadcast({ action: 'setEnabled', enabled });
});

document.querySelectorAll('.pet-card').forEach((card, i) => {
  card.addEventListener('click', () => {
    selectedIdx = i;
    updateCards();
  });
});

document.getElementById('showBtn').addEventListener('click', () => {
  // Persist choice (used by storage.onChanged + new page loads)...
  chrome.storage.local.set({ smcPet: selectedIdx, smcHidden: false, smcEnabled: true });
  // ...AND message every open tab directly, so the pet switches instantly
  // without a page refresh.
  broadcast({ action: 'switchPet', idx: selectedIdx });
  window.close();
});
