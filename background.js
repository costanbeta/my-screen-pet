// Inject the pet into tabs that were already open before the extension was
// installed/updated. Newly loaded pages get content.js automatically via the
// content_scripts declaration in manifest.json — this covers the existing ones.

function injectIntoOpenTabs() {
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs) {
      // Only http(s)/file pages can run content scripts — skip chrome://,
      // the Web Store, new-tab page, etc.
      if (!tab.id || !/^(https?|file):/.test(tab.url || '')) continue;
      // Skip standalone image/SVG/PDF documents — they have no <head>/<body>.
      if (/\.(svg|png|jpe?g|gif|webp|bmp|ico|pdf|xml)(\?|#|$)/i.test(tab.url || '')) continue;
      chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: false },
        files: ['content.js']
      }).catch(() => { /* tab not injectable — ignore */ });
    }
  });
}

chrome.runtime.onInstalled.addListener(injectIntoOpenTabs);
chrome.runtime.onStartup.addListener(injectIntoOpenTabs);
