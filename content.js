(function () {
  'use strict';

  var STORAGE_PREFIX = 'yt-video-notes:v1:';
  var UI_MINIMIZED_KEY = 'yt-video-notes:ui:minimized';

  var wrap = null;
  var panel = null;
  var fab = null;
  var textarea = null;
  var statusEl = null;
  var statusTimer = null;
  var currentVideoId = null;
  var autosaveTimer = null;
  var AUTOSAVE_DEBOUNCE_MS = 1000;

  function getVideoIdFromUrl() {
    try {
      var url = new URL(window.location.href);
      if (url.pathname === '/watch') {
        return url.searchParams.get('v');
      }
    } catch (_e) {
      return null;
    }
    return null;
  }

  function storageKey(videoId) {
    return STORAGE_PREFIX + videoId;
  }

  function loadNote(videoId) {
    if (!videoId) {
      return '';
    }
    try {
      return window.localStorage.getItem(storageKey(videoId)) || '';
    } catch (_err) {
      setStatus('Could not read storage.');
      return '';
    }
  }

  function saveNote(videoId, text) {
    if (!videoId) {
      return false;
    }
    try {
      window.localStorage.setItem(storageKey(videoId), text);
      return true;
    } catch (_err) {
      setStatus('Could not save (quota or blocked).');
      return false;
    }
  }

  function isMinimized() {
    try {
      return window.localStorage.getItem(UI_MINIMIZED_KEY) === '1';
    } catch (_err) {
      return false;
    }
  }

  function setMinimizedPreference(minimized) {
    try {
      window.localStorage.setItem(UI_MINIMIZED_KEY, minimized ? '1' : '0');
    } catch (_err) {
      /* preference only; ignore */
    }
    applyMinimizedUi(minimized);
  }

  function applyMinimizedUi(minimized) {
    if (!wrap) {
      return;
    }
    wrap.classList.toggle('yt-notes-wrap--minimized', minimized);
    if (fab) {
      fab.setAttribute('aria-expanded', minimized ? 'false' : 'true');
    }
    if (panel) {
      panel.setAttribute('aria-hidden', minimized ? 'true' : 'false');
    }
  }

  function setStatus(message) {
    if (!statusEl) {
      return;
    }
    statusEl.textContent = message || '';
    if (statusTimer) {
      window.clearTimeout(statusTimer);
    }
    if (message) {
      statusTimer = window.setTimeout(function () {
        statusEl.textContent = '';
        statusTimer = null;
      }, 2500);
    }
  }

  function flushPendingSave() {
    if (autosaveTimer) {
      window.clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    if (currentVideoId && textarea) {
      saveNote(currentVideoId, textarea.value);
    }
  }

  function runDebouncedSave() {
    if (!currentVideoId || !textarea) {
      return;
    }
    var ok = saveNote(currentVideoId, textarea.value);
    if (ok) {
      setStatus('Saved.');
    }
  }

  function scheduleAutosave() {
    if (autosaveTimer) {
      window.clearTimeout(autosaveTimer);
    }
    autosaveTimer = window.setTimeout(function () {
      autosaveTimer = null;
      runDebouncedSave();
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  function noteIconSvg() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '22');
    svg.setAttribute('height', '22');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute(
      'd',
      'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z',
    );
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.75');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    var line1 = document.createElementNS(ns, 'line');
    line1.setAttribute('x1', '8');
    line1.setAttribute('y1', '13');
    line1.setAttribute('x2', '16');
    line1.setAttribute('y2', '13');
    line1.setAttribute('stroke', 'currentColor');
    line1.setAttribute('stroke-width', '1.75');
    line1.setAttribute('stroke-linecap', 'round');
    svg.appendChild(line1);
    var line2 = document.createElementNS(ns, 'line');
    line2.setAttribute('x1', '8');
    line2.setAttribute('y1', '17');
    line2.setAttribute('x2', '13');
    line2.setAttribute('y2', '17');
    line2.setAttribute('stroke', 'currentColor');
    line2.setAttribute('stroke-width', '1.75');
    line2.setAttribute('stroke-linecap', 'round');
    svg.appendChild(line2);
    return svg;
  }

  function ensureUi() {
    if (wrap) {
      return;
    }

    wrap = document.createElement('div');
    wrap.className = 'yt-notes-wrap yt-notes-wrap--hidden';

    fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'yt-notes-fab';
    fab.setAttribute('aria-label', 'Open video notes');
    fab.appendChild(noteIconSvg());
    fab.addEventListener('click', function () {
      setMinimizedPreference(false);
      if (textarea) {
        textarea.focus();
      }
    });

    panel = document.createElement('div');
    panel.className = 'yt-notes-panel';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', 'Video notes');

    var header = document.createElement('div');
    header.className = 'yt-notes-header';

    var headerText = document.createElement('div');
    headerText.className = 'yt-notes-header-text';

    var title = document.createElement('h2');
    title.className = 'yt-notes-title';
    title.textContent = 'My summary';

    statusEl = document.createElement('span');
    statusEl.className = 'yt-notes-status';

    headerText.appendChild(title);
    headerText.appendChild(statusEl);

    var minimizeBtn = document.createElement('button');
    minimizeBtn.type = 'button';
    minimizeBtn.className = 'yt-notes-icon-btn yt-notes-minimize-btn';
    minimizeBtn.setAttribute('aria-label', 'Minimize notes');
    minimizeBtn.textContent = '\u2212';

    minimizeBtn.addEventListener('click', function () {
      flushPendingSave();
      setMinimizedPreference(true);
      fab.focus();
    });

    header.appendChild(headerText);
    header.appendChild(minimizeBtn);

    textarea = document.createElement('textarea');
    textarea.className = 'yt-notes-textarea';
    textarea.setAttribute(
      'placeholder',
      'Summarize what you watched for this video…',
    );
    textarea.setAttribute('spellcheck', 'true');

    textarea.addEventListener('input', function () {
      scheduleAutosave();
    });

    panel.appendChild(header);
    panel.appendChild(textarea);

    wrap.appendChild(panel);
    wrap.appendChild(fab);

    document.documentElement.appendChild(wrap);

    applyMinimizedUi(isMinimized());
  }

  function syncToVideo() {
    ensureUi();
    flushPendingSave();
    var id = getVideoIdFromUrl();
    currentVideoId = id;

    if (!id) {
      wrap.classList.add('yt-notes-wrap--hidden');
      return;
    }

    wrap.classList.remove('yt-notes-wrap--hidden');
    textarea.value = loadNote(id);
    setStatus('');
    applyMinimizedUi(isMinimized());
  }

  syncToVideo();

  window.addEventListener('pagehide', flushPendingSave);

  window.addEventListener('popstate', syncToVideo);

  var lastHref = window.location.href;
  window.setInterval(function () {
    if (window.location.href !== lastHref) {
      lastHref = window.location.href;
      syncToVideo();
    }
  }, 500);
})();
