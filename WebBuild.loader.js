<!DOCTYPE html>
<html lang="en-us">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, height=device-height, initial-scale=1.0, user-scalable=no">
    <title>Haste</title>
    <style>
      html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #000; }
      #unity-canvas { position: absolute; inset: 0; width: 100vw; height: 100vh; background: #000; display: block; outline: none; }
      #loading { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(60vw, 480px);
        color: #fff; font: 14px system-ui, sans-serif; text-align: center; }
      #hint { margin-top: 10px; font-size: 10px; color: #aaa; }
      #bar { height: 6px; background: #333; border-radius: 3px; overflow: hidden; margin-top: 10px; }
      #bar-fill { height: 100%; width: 0; background: #ffb52e; transition: width .2s; }
      #warning { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); color: #000; font: 14px system-ui, sans-serif; }
      /* Scene-change loading overlay (shown by the game via PortLoading.jslib), ported from the MOMO build.
         Only transform/opacity animate, which the browser runs off the main thread, so it keeps moving
         while Unity is blocked loading the next scene. */
      #port-loading { position: absolute; inset: 0; pointer-events: none; display: none; opacity: 0; z-index: 5; }
      #port-loading.on { display: block; animation: pl-in .2s ease-out .25s forwards; } /* quick flashes never show it */
      #port-loading.done { display: block; opacity: 1; transition: opacity .25s ease-in; }
      #port-loading .bar { position: absolute; left: 6%; right: 6%; bottom: 7%; height: 1.1%; min-height: 5px;
        background: rgba(0,0,0,.25); border-radius: 999px; overflow: hidden; }
      #port-loading .fill { width: 100%; height: 100%; background: #ff5fa2; border-radius: 999px;
        transform-origin: left center; transform: scaleX(0); }
      #port-loading.on .fill { animation: pl-fill 7s cubic-bezier(.1,.7,.3,1) forwards; }
      #port-loading.done .fill { transform: scaleX(1); transition: transform .15s ease-out; }
      #port-loading .cat { position: absolute; right: 3%; bottom: 11%; width: min(13vw, 23vh); aspect-ratio: 1;
        border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 4px #ff5fa2, 0 4px 14px rgba(0,0,0,.25);
        animation: pl-spin 1.2s linear infinite; }
      @keyframes pl-in { to { opacity: 1; } }
      @keyframes pl-fill { from { transform: scaleX(0); } to { transform: scaleX(.92); } } /* eases toward 92% until done */
      @keyframes pl-spin { to { transform: rotate(360deg); } }
      /* Loading clicker: press E (or click the picture) while the game loads. Progress is saved in this browser. */
      #port-clicker { position: absolute; right: 3%; top: 50%; transform: translateY(-50%); z-index: 7; display: none;
        text-align: center; color: #fff; font: 700 12px system-ui, sans-serif; text-shadow: 0 2px 4px rgba(0,0,0,.6);
        user-select: none; -webkit-user-select: none; }
      #port-clicker.on { display: block; opacity: 0; animation: pl-in .2s ease-out .25s forwards; }
      #port-clicker img { width: min(9vw, 11vh); aspect-ratio: 1; border-radius: 50%; object-fit: cover; cursor: pointer;
        box-shadow: 0 0 0 4px #ff5fa2, 0 4px 14px rgba(0,0,0,.35); display: block; margin: 0 auto 8px; }
      #port-clicker img.boing { animation: pc-boing .35s cubic-bezier(.3,1.8,.5,1); }
      #port-clicker .hint { font-weight: 400; font-size: 10px; opacity: .8; margin-top: 2px; }
      #port-clicker .plus { position: absolute; left: 50%; top: 0; color: #ff5fa2; pointer-events: none;
        animation: pc-up .6s ease-out forwards; }
      @keyframes pc-boing { 0% { transform: scale(1); } 30% { transform: scale(1.22, .82); } 55% { transform: scale(.9, 1.12); }
        75% { transform: scale(1.05, .96); } 100% { transform: scale(1); } }
      @keyframes pc-up { to { transform: translate(-50%, -40px); opacity: 0; } }
      /* Run Music mod: the player's own songs + optional lyrics (Karaoke). Opened from the game's Settings
         (General > Run Music songs). Files stay on the player's device (IndexedDB); nothing is uploaded. */
      #rm-panel { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 20;
        width: min(560px, calc(100vw - 24px)); max-height: calc(100vh - 40px); overflow: auto; color: #fff; outline: none;
        background: rgba(30, 20, 46, .62); -webkit-backdrop-filter: blur(18px) saturate(160%); backdrop-filter: blur(18px) saturate(160%);
        border: 1px solid rgba(255,255,255,.22); border-radius: 20px; box-shadow: 0 20px 60px rgba(0,0,0,.45);
        font: 14px system-ui, sans-serif; padding: 18px 18px 14px; display: none; }
      #rm-panel.open { display: block; }
      #rm-panel h2 { margin: 0 0 4px; font-size: 19px; }
      #rm-panel .sub { color: rgba(255,255,255,.7); font-size: 12px; margin-bottom: 10px; }
      #rm-panel .row { display: flex; align-items: center; gap: 8px; margin: 8px 0; flex-wrap: wrap; }
      #rm-panel button { background: rgba(255,255,255,.12); color: #fff; border: 1px solid rgba(255,255,255,.18);
        border-radius: 10px; padding: 6px 11px; cursor: pointer; font: inherit; }
      #rm-panel button:hover { background: rgba(255,255,255,.22); }
      #rm-panel button.pink { background: #ff5fa2; border-color: #ff5fa2; color: #1a0f22; font-weight: 700; }
      #rm-panel button:disabled { opacity: .5; cursor: default; }
      #rm-close { position: absolute; top: 12px; right: 12px; }
      #rm-status { color: #ffd36e; font-size: 12px; min-height: 16px; }
      #rm-list { list-style: none; margin: 6px 0; padding: 0; }
      #rm-list li { display: flex; align-items: center; gap: 6px; padding: 7px 9px; border-radius: 12px;
        background: rgba(255,255,255,.08); margin: 5px 0; flex-wrap: wrap; }
      #rm-list li.cur { box-shadow: inset 0 0 0 2px #ff5fa2; }
      #rm-list .nm { flex: 1 1 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; font-weight: 600; }
      #rm-list .badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: rgba(255,95,162,.25); color: #ffc2dc; }
      #rm-list .badge.text { background: rgba(255,211,110,.22); color: #ffe7ad; }
      #rm-list button { padding: 3px 8px; font-size: 12px; }
      #rm-list .off { font-size: 11px; color: rgba(255,255,255,.7); min-width: 46px; text-align: center; }
      #rm-panel .hint { color: rgba(255,255,255,.65); font-size: 12px; line-height: 1.45; }
      #rm-sync { display: none; margin-top: 10px; padding: 12px; border-radius: 14px; background: rgba(0,0,0,.25); text-align: center; }
      #rm-sync.on { display: block; }
      /* Lyrics editor: the song's loudness over time (louder = taller) with the lyric lines on top, draggable. */
      #rm-panel.behind { display: none; }
      #rm-edit { display: none; position: absolute; left: 2%; right: 2%; bottom: 2%; z-index: 21; padding: 10px 12px 8px;
        border-radius: 16px; background: rgba(26,15,34,.94); border: 1px solid rgba(255,255,255,.16); color: #fff;
        font: 13px system-ui, sans-serif; box-shadow: 0 10px 40px rgba(0,0,0,.5); outline: none; }
      #rm-edit.open { display: block; }
      #rm-edit .bar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
      #rm-edit button { background: rgba(255,255,255,.12); color: #fff; border: 1px solid rgba(255,255,255,.18);
        border-radius: 9px; padding: 4px 10px; font: inherit; cursor: pointer; }
      #rm-edit button:hover { background: rgba(255,255,255,.22); }
      #rm-edit button.pink { background: #ff5fa2; border-color: #ff5fa2; color: #1a0f22; font-weight: 700; }
      #rm-edit button:disabled { opacity: .45; cursor: default; }
      #rm-edit label { display: inline-flex; align-items: center; gap: 4px; }
      #rm-ed-title { max-width: 32ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #rm-ed-time { font-variant-numeric: tabular-nums; min-width: 64px; color: #ffd36e; }
      #rm-ed-wrap { position: relative; }
      #rm-ed-cv { display: block; width: 100%; height: 230px; border-radius: 10px; background: #120a18; touch-action: none; cursor: default; }
      #rm-ed-text { display: none; position: absolute; z-index: 2; font: 600 13px system-ui, sans-serif; padding: 3px 6px;
        border-radius: 6px; border: 2px solid #ff5fa2; background: #fff; color: #1a0f22; min-width: 200px; }
      #rm-edit .hint { color: rgba(255,255,255,.6); font-size: 11.5px; margin-top: 6px; line-height: 1.4; }
      #rm-sync .l1 { font-size: 20px; font-weight: 800; margin: 6px 0; }
      #rm-sync .l2 { color: rgba(255,255,255,.65); }
      #rm-now { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); z-index: 8; pointer-events: none;
        padding: 7px 16px; border-radius: 999px; font: 600 14px system-ui, sans-serif; color: #fff;
        background: rgba(255,255,255,.14); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
        border: 1px solid rgba(255,255,255,.25); opacity: 0; transition: opacity .4s; }
      #rm-now.show { opacity: 1; }
      /* Karaoke: frosted-glass card; the sung part of the line fills pink-to-gold (word by word with enhanced .lrc). */
      #rm-karaoke { position: absolute; left: var(--kx, 50%); top: var(--ky, 85%); transform: translate(-50%, -50%); z-index: 8; pointer-events: none;
        max-width: min(88vw, 920px); padding: 14px 26px 12px; border-radius: 22px; text-align: center;
        background: rgba(255,255,255,.12); -webkit-backdrop-filter: blur(16px) saturate(170%); backdrop-filter: blur(16px) saturate(170%);
        border: 1px solid rgba(255,255,255,.28); box-shadow: 0 10px 40px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.25);
        font-family: system-ui, sans-serif; opacity: 0; transition: opacity .35s; }
      #rm-karaoke.on { opacity: 1; }
      /* "No background": just the words, with a dark outline so they stay readable on any scene */
      #rm-karaoke.nobg { background: none; -webkit-backdrop-filter: none; backdrop-filter: none; border-color: transparent; box-shadow: none; }
      #rm-karaoke.nobg .ch, #rm-karaoke.nobg .nxt { text-shadow: 0 0 2px #000, 0 0 3px #000, 1px 1px 2px #000, -1px -1px 2px #000, 0 2px 6px rgba(0,0,0,.9); }
      #rm-karaoke.nobg .ch { color: rgba(255,255,255,.85); }
      #rm-karaoke.nobg .ch.on { color: var(--c); }
      /* While the song manager is open the lyrics can be dragged to a new place */
      #rm-karaoke.edit { opacity: 1; pointer-events: auto; cursor: move; outline: 2px dashed #ff5fa2; outline-offset: 4px; touch-action: none; user-select: none; }
      #rm-karaoke .cur { font-size: clamp(18px, 2.5vw, 34px); font-weight: 800; line-height: 1.3; }
      #rm-karaoke .ch { color: rgba(255,255,255,.62); text-shadow: 0 2px 6px rgba(0,0,0,.35); transition: color .06s linear; }
      #rm-karaoke .ch.on { color: var(--c); text-shadow: 0 0 12px rgba(255,95,162,.45), 0 2px 6px rgba(0,0,0,.35); }
      #rm-karaoke .nxt { margin-top: 6px; font-size: clamp(13px, 1.5vw, 19px); color: rgba(255,255,255,.75); text-shadow: 0 2px 6px rgba(0,0,0,.35); }
      #rm-karaoke .pop { animation: rm-pop .3s ease-out; }
      @keyframes rm-pop { from { transform: translateY(6px); opacity: .3; } to { transform: none; opacity: 1; } }
      /* ---- Haste look for the Run Music windows: the game's own Akzidenz-Grotesk fonts, dark navy panels,
         square corners with HUD-style corner brackets, cyan banner accent, uppercase buttons that turn white
         like the game's selected tabs. ---- */
      @font-face { font-family: "HasteBold"; src: url("haste-bold.otf") format("opentype"); font-display: swap; }
      @font-face { font-family: "HasteSuper"; src: url("haste-super.otf") format("opentype"); font-display: swap; }
      #rm-panel { font-family: "HasteBold", system-ui, sans-serif; background: rgba(11, 19, 30, .94);
        -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); border: 0; border-radius: 0;
        box-shadow: 0 24px 70px rgba(0,0,0,.6); padding: 26px 28px 20px; }
      #rm-panel::before, #rm-panel::after { content: ""; position: absolute; width: 22px; height: 22px; pointer-events: none;
        border: 3px solid #4cc4d9; }
      #rm-panel::before { left: 8px; top: 8px; border-right: 0; border-bottom: 0; }
      #rm-panel::after { right: 8px; bottom: 8px; border-left: 0; border-top: 0; }
      #rm-panel h2 { font-family: "HasteSuper", "HasteBold", system-ui, sans-serif; font-size: 34px; letter-spacing: .5px;
        text-transform: uppercase; margin: 0 0 2px; text-shadow: 0 3px 0 rgba(0,0,0,.35); }
      #rm-panel .sub, #rm-panel .hint { font-family: system-ui, sans-serif; }
      #rm-panel .sub { text-transform: uppercase; letter-spacing: .6px; font-size: 11px; color: #8fa3b8; margin-bottom: 14px; }
      #rm-panel .row { text-transform: uppercase; letter-spacing: .4px; font-size: 13px; }
      #rm-panel label { display: inline-flex; align-items: center; gap: 5px; }
      #rm-panel input[type=radio], #rm-panel input[type=checkbox], #rm-panel input[type=range] { accent-color: #4cc4d9; }
      #rm-panel button { font-family: "HasteBold", system-ui, sans-serif; text-transform: uppercase; letter-spacing: .5px;
        background: rgba(255,255,255,.07); border: 2px solid rgba(255,255,255,.14); border-radius: 0; padding: 7px 12px 5px;
        transition: background .12s, color .12s, border-color .12s; }
      #rm-panel button:hover:not(:disabled) { background: #fff; color: #0b131e; border-color: #fff; }
      #rm-panel button.pink { background: #4cc4d9; border-color: #4cc4d9; color: #0b131e; }
      #rm-panel button.pink:hover:not(:disabled) { background: #fff; border-color: #fff; }
      #rm-close { top: 14px; right: 14px; font-size: 16px; }
      #rm-status { font-family: "HasteBold", system-ui, sans-serif; color: #ffd23f; text-transform: uppercase; letter-spacing: .4px; }
      #rm-list li { background: rgba(255,255,255,.05); border-radius: 0; border-left: 4px solid rgba(255,255,255,.18); }
      #rm-list li.cur { box-shadow: none; border-left-color: #4cc4d9; background: rgba(76,196,217,.12); }
      #rm-list .nm { text-transform: uppercase; letter-spacing: .4px; }
      #rm-list .badge { border-radius: 0; background: rgba(76,196,217,.2); color: #9fe6f2; text-transform: uppercase; letter-spacing: .4px; }
      #rm-list .badge.text { background: rgba(255,210,63,.18); color: #ffe38a; }
      #rm-sync { border-radius: 0; background: rgba(76,196,217,.1); border-left: 4px solid #4cc4d9; }
      #rm-sync .l1 { font-family: "HasteSuper", "HasteBold", system-ui, sans-serif; }
      #rm-now { font-family: "HasteBold", system-ui, sans-serif; text-transform: uppercase; letter-spacing: .5px;
        border-radius: 0; background: rgba(11,19,30,.85); border: 0; border-left: 4px solid #4cc4d9; }
      #rm-karaoke { border-radius: 6px; }
      #rm-karaoke .cur { font-family: "HasteBold", system-ui, sans-serif; letter-spacing: .3px; }
      #rm-karaoke .nxt { font-family: "HasteBold", system-ui, sans-serif; }
    </style>
  <script>
      // Self-heal: if the game fails to load (e.g. a download piece got corrupted in the cache on a flaky
      // connection), clear the cached pieces and the service worker, then reload once.
      window.__portHeal = function () {
        try { if (sessionStorage.getItem("portHealed")) return false; sessionStorage.setItem("portHealed", "1"); } catch (e) { return false; }
        var jobs = [];
        if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }));
        if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }));
        Promise.all(jobs).catch(function () {}).then(function () { location.reload(); });
        return true;
      };
    </script>
    <script>
      // Split-file support for Cloudflare Pages (see sw.js). Unity starts once the service worker controls the page.
      window.__swReady = ("serviceWorker" in navigator)
        ? navigator.serviceWorker.register("sw.js").then(function () {
            if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
            if (navigator.serviceWorker.controller) return;
            return new Promise(function (res) { navigator.serviceWorker.addEventListener("controllerchange", res, { once: true }); });
          })
        : Promise.reject(new Error("This browser doesn't support service workers, which this page needs."));
    </script>
  </head>
  <body>
    <canvas id="unity-canvas" tabindex="-1"></canvas>
    <div id="loading">Loading Haste… <span id="pct">0%</span><div id="bar"><div id="bar-fill"></div></div><div id="hint">First load downloads the game once. After that it starts from your browser's cache.</div></div>
    <div id="port-loading"><div class="bar"><div class="fill"></div></div><img class="cat" src="loading-cat.png" alt=""></div>
    <div id="port-clicker"><img src="port-pfp.png" alt="" draggable="false"><div><span id="pc-count">0</span> clicks</div><div class="hint">Press E or click while you wait</div></div>
    <div id="rm-panel" role="dialog" aria-label="Run Music songs" tabindex="-1">
      <button id="rm-close" title="Close (Esc)">✕</button>
      <h2>♪ Run Music songs</h2>
      <div class="sub">Turn Run Music and Karaoke on or off in Settings &gt; General. Your songs stay on this device.</div>
      <div class="row"><button class="pink" id="rm-add">+ Add songs</button>
        <button id="rm-prev" title="Previous">⏮</button><button id="rm-play" title="Play / pause">▶</button><button id="rm-next" title="Next">⏭</button>
        <label><input type="checkbox" id="rm-shuffle"> Shuffle</label>
        <span style="flex:1"></span>Volume <input type="range" id="rm-vol" min="0" max="1" step="0.01" value="0.8" style="width:110px"></div>
      <div class="row">Lyrics look:
        <label><input type="radio" name="rm-bg" value="glass"> Glass</label>
        <label><input type="radio" name="rm-bg" value="none"> No background</label></div>
      <div class="row">Lyrics position: <button id="rm-pos-top">Top</button><button id="rm-pos-mid">Middle</button><button id="rm-pos-bot">Bottom</button>
        <span class="hint">or drag the lyrics on the screen while this window is open</span></div>
      <div class="row">Auto sync listens to:
        <label title="Keeps what is in the middle of the stereo mix, where the singer usually is. No download, less clean."><input type="radio" name="rm-sep" value="quick"> Singer only</label>
        <label title="The whole song, instruments included."><input type="radio" name="rm-sep" value="off"> Whole song</label></div>
      <div id="rm-status"></div>
      <ul id="rm-list"></ul>
      <div id="rm-sync"><div class="l2" id="rm-sync-info"></div><div class="l1" id="rm-sync-cur"></div><div class="l2" id="rm-sync-nxt"></div>
        <div class="row" style="justify-content:center"><button class="pink" id="rm-sync-tap">Tap (Space)</button>
          <button id="rm-sync-undo">Undo (Backspace)</button><button id="rm-sync-cancel">Cancel (Esc)</button></div></div>
      <div class="hint">Lyrics are optional. <b>Lyrics</b> loads a .lrc file (already timed; word-by-word .lrc works too) or a .txt file.
        <b>Auto sync</b> listens to the song and times the lyrics by itself (no lyrics loaded? it writes them from what it hears).
        <b>Edit</b> shows the song's waveform with the lyrics on it: drag lines and words to where they are sung.
        <b>Manual sync</b>: the song plays from the start and you press Space as each line begins.
        <b>− / +</b> moves a song's lyrics 0.1 s earlier or later.</div>
      <input type="file" id="rm-files" accept="audio/*" multiple hidden>
      <input type="file" id="rm-lyrfile" accept=".lrc,.txt,text/plain" hidden>
    </div>
    <div id="rm-edit" role="dialog" aria-label="Edit lyrics timing" tabindex="-1">
      <div class="bar">
        <b id="rm-ed-title">Edit</b>
        <button class="pink" id="rm-ed-play" title="Play / pause (Space)">▶</button>
        <span id="rm-ed-time">0:00.00</span>
        <button id="rm-ed-zout" title="Zoom out (Ctrl + scroll)">−</button><button id="rm-ed-zin" title="Zoom in (Ctrl + scroll)">+</button>
        <label title="The singing from the last Auto sync of this song with Singer only (pink)"><input type="checkbox" id="rm-ed-voc" checked> Show singer</label>
        <button id="rm-ed-here" title="Move the selected line to start at the playhead, then select the next line (Enter)">Line starts here</button>
        <button id="rm-ed-undo" title="Undo (Ctrl+Z)">Undo</button>
        <span style="flex:1"></span>
        <button class="pink" id="rm-ed-save">Save</button><button id="rm-ed-cancel" title="Close without saving (Esc)">Cancel</button>
      </div>
      <div id="rm-ed-wrap"><canvas id="rm-ed-cv"></canvas><input id="rm-ed-text" type="text" spellcheck="false" autocomplete="off"></div>
      <div class="hint">Taller = louder; pink = the singer. <b>Drag a line</b> to move it (with its words); <b>Shift+drag</b> also moves every line after it.
        <b>Drag a word mark</b> (the small ticks) to time one word. <b>Double-click a line</b> to change its words.
        Click the waveform to jump there; scroll to move along the song, Ctrl+scroll to zoom. The lyrics on screen show your changes as the song plays.</div>
    </div>
    <div id="rm-now"></div>
    <div id="rm-karaoke"><div class="cur"></div><div class="nxt"></div></div>
    <div id="warning"></div>
    <script>
      // Called by the game (PortLoading.jslib): true while a scene loads behind a screen wipe, false after.
      window.portLoading = (function () {
        var el = document.getElementById("port-loading"), hideTimer = 0, settle = 0;
        function finish() {
          settle = 0;
          if (getComputedStyle(el).opacity < 0.01) { el.className = ""; return; } // never became visible
          el.className = "done"; // fill the bar to 100%, then fade out
          hideTimer = setTimeout(function () {
            el.style.opacity = "0";
            hideTimer = setTimeout(function () { el.className = ""; el.style.opacity = ""; }, 260);
          }, 180);
        }
        return function (on) {
          if (on) {
            if (settle) { clearTimeout(settle); settle = 0; } // back-to-back loads: keep the same bar going
            if (el.className === "on") return;
            clearTimeout(hideTimer);
            el.className = "";
            el.style.opacity = "";
            void el.offsetWidth; // restart the animations from zero
            el.className = "on";
          } else if (el.className === "on" && !settle) {
            settle = setTimeout(finish, 300);
          }
        };
      })();
      var canvas = document.querySelector("#unity-canvas");
      // Entering/leaving fullscreen resizes the canvas, which clears it to black until the game has rebuilt its
      // render buffers and drawn again. Show the loading overlay over that gap instead of a black screen, hide it
      // once the game has drawn a few frames at the new size, and log how long the switch took.
      document.addEventListener("fullscreenchange", function () {
        if (!window.portLoading) return;
        var w0 = canvas.width, h0 = canvas.height, t0 = performance.now(), resized = false, after = 0, done = false;
        window.portLoading(true);
        function finish(why) {
          if (done) return; done = true;
          window.portLoading(false);
          console.warn("[WebPort] fullscreen switch: " + Math.round(performance.now() - t0) + " ms (" + why + ")");
        }
        setTimeout(function () { finish("timeout"); }, 10000);
        (function tick() {
          if (done) return;
          if (!resized && (canvas.width !== w0 || canvas.height !== h0)) resized = true;
          if (resized && ++after >= 3) return finish("drawn");
          if (!resized && performance.now() - t0 > 1500) return finish("no resize");
          requestAnimationFrame(tick);
        })();
      });
      // If the GPU runs out of memory the browser drops the WebGL context and the game goes black; say so.
      canvas.addEventListener("webglcontextlost", function () {
        unityShowBanner("The graphics card ran out of memory. Reload the page to keep playing (your progress is saved).", "error");
      });
      function unityShowBanner(msg, type) {
        if (type == "error" && window.__portHeal && window.__portHeal()) return; // deploy.mjs: clear cache + reload once
        var w = document.querySelector("#warning");
        var div = document.createElement("div");
        div.textContent = msg;
        div.style = "padding: 8px 12px; margin-bottom: 4px; background: " + (type == "error" ? "#f55" : "#fd5") + ";";
        w.appendChild(div);
        if (type != "error") setTimeout(function () { w.removeChild(div); }, 5000);
      }
      var buildUrl = "Build";
      var config = {
        arguments: [],
        dataUrl: buildUrl + "/WebBuild.data.unityweb",
        frameworkUrl: buildUrl + "/WebBuild.framework.js.unityweb",
        codeUrl: buildUrl + "/WebBuild.wasm.unityweb",
        streamingAssetsUrl: "StreamingAssets",
        companyName: "Landfall",
        productName: "Haste",
        productVersion: "release.1.10.b",
        showBanner: unityShowBanner,
        cacheControl: function () { return "no-store"; },
        autoSyncPersistentDataPath: true, // keep save files between visits
        // Sharp on high-density screens (up to 2x), capped at 2560 px render width. The game's adaptive quality
        // lowers this at runtime only if the device can't keep up (PortSetRenderScale).
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2, 2560 / Math.max(1, window.innerWidth)),
      };
      var script = document.createElement("script");
      script.src = buildUrl + "/WebBuild.loader.js";
      script.onload = function () {
        createUnityInstance(canvas, config, function (p) {
          document.querySelector("#bar-fill").style.width = 100 * p + "%";
          document.querySelector("#pct").textContent = Math.round(100 * p) + "%";
        }).then(function (inst) {
          window.unityInstance = inst; if (window.portRunMusicReady) window.portRunMusicReady();
          document.querySelector("#loading").style.display = "none";
          try { sessionStorage.removeItem("portHealed"); } catch (e) {}
          canvas.focus();
        }).catch(function (message) { if (!(window.__portHeal && window.__portHeal())) alert(message); });
      };
      window.__swReady.then(function () { document.body.appendChild(script); }, function (e) { alert(e.message); });
    </script>
    <script>
      // Loading clicker: active only while a loading screen is up (first download or a scene load); stops when it ends.
      (function () {
        var box = document.getElementById("port-clicker"), img = box.querySelector("img"), out = document.getElementById("pc-count");
        var boot = document.getElementById("loading"), scene = document.getElementById("port-loading");
        var n = 0, active = false;
        try { n = parseInt(localStorage.getItem("portClicks"), 10) || 0; } catch (e) {}
        out.textContent = n;
        function click() {
          if (!active) return;
          n++; out.textContent = n;
          try { localStorage.setItem("portClicks", String(n)); } catch (e) {}
          img.classList.remove("boing"); void img.offsetWidth; img.classList.add("boing");
          var p = document.createElement("div"); p.className = "plus"; p.textContent = "+1";
          box.appendChild(p); setTimeout(function () { p.remove(); }, 650);
        }
        function update() {
          var on = boot.style.display !== "none" || scene.className === "on";
          if (on === active) return;
          active = on; box.className = on ? "on" : "";
        }
        new MutationObserver(update).observe(boot, { attributes: true, attributeFilter: ["style"] });
        new MutationObserver(update).observe(scene, { attributes: true, attributeFilter: ["class"] });
        document.addEventListener("keydown", function (e) {
          if (active && !e.repeat && (e.key === "e" || e.key === "E")) click();
        }, true);
        img.addEventListener("pointerdown", function (e) { e.preventDefault(); click(); });
        update();
      })();
    </script>
    <script>
      // Run Music "Auto sync": listens to the song with a speech-recognition model (Whisper, word timestamps) that runs
      // in this browser (nothing is uploaded), then matches the lyric lines to the words it heard and saves the result
      // as word-timed .lrc. With no lyrics loaded it writes lyrics from what it hears.
      // Models (q8, downloaded once and cached by the browser): onnx-community/whisper-base_timestamped (~77 MB) first;
      // if under 92% of the lyric words are recognised, a second pass with whisper-small_timestamped (~250 MB, more
      // accurate on fast or unclear singing) and each word takes its time from whichever pass heard it.
      window.portAutoSync = (function () {
        var LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
        var MODELS = { base: "onnx-community/whisper-base_timestamped", small: "onnx-community/whisper-small_timestamped" };
        // Download size (MB) per model and device. The graphics card (WebGPU, fp16 encoder + 4-bit decoder) is about
        // 3-4x faster than the CPU (WebAssembly, 8-bit), which is used when WebGPU is not available or fails.
        var MB = { webgpu: { base: 165, small: 410 }, wasm: { base: 77, small: 250 } };
        var DTYPE = { webgpu: { encoder_model: "fp16", decoder_model_merged: "q4" }, wasm: { encoder_model: "q8", decoder_model_merged: "q8" } };
        var device = null;
        async function pickDevice() {
          if (device) return device;
          device = "wasm";
          try { var ad = navigator.gpu && await navigator.gpu.requestAdapter(); if (ad && ad.features && ad.features.has("shader-f16")) device = "webgpu"; } catch (e) {}
          return device;
        }
        // The model runs in a Web Worker so the page (and the game) keep running while it works.
        var WORKER_SRC = [
          'import { pipeline, env } from "' + LIB + '";',
          'env.allowLocalModels = false;',
          'const asr = {};',
          'self.onmessage = async (e) => {',
          '  const { id, cmd, audio, offset, model, language, device, dtype } = e.data;',
          '  const key = model + "|" + device;',
          '  try {',
          '    if (cmd === "load") {',
          '      if (!asr[key]) asr[key] = await pipeline("automatic-speech-recognition", model, {',
          '        dtype, device,',
          '        progress_callback: (p) => { if (p.status === "progress" && p.total) self.postMessage({ id, progress: { file: p.file, loaded: p.loaded, total: p.total } }); }',
          '      });',
          '      self.postMessage({ id, done: true });',
          '    } else if (cmd === "words") {',
          '      const opts = { return_timestamps: "word", task: "transcribe", max_new_tokens: 300 }; if (language) opts.language = language;',
          '      const out = await asr[key](audio, opts);',
          '      const words = (out.chunks || []).map(c => ({ w: String(c.text || "").trim(), s: (c.timestamp && c.timestamp[0] != null ? c.timestamp[0] : 0) + offset, e: (c.timestamp && c.timestamp[1] != null ? c.timestamp[1] : (c.timestamp ? c.timestamp[0] : 0)) + offset })).filter(x => x.w);',
          '      self.postMessage({ id, done: true, words });',
          '    }',
          '  } catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }',
          '};'
        ].join("\n");

        // One Web Worker per model, started on first use; call(cmd, data) -> Promise of the worker's reply.
        function workerCaller(src) {
          var worker = null, nextId = 1, waiting = {};
          return function (cmd, data, onProgress, transfer) {
            if (!worker) {
              worker = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })), { type: "module" });
              worker.onmessage = function (e) {
                var m = e.data, w = waiting[m.id]; if (!w) return;
                if (m.progress) { if (w.onProgress) w.onProgress(m.progress); return; }
                delete waiting[m.id];
                if (m.error) w.reject(new Error(m.error)); else w.resolve(m);
              };
              worker.onerror = function (e) { Object.keys(waiting).forEach(function (k) { waiting[k].reject(new Error(e.message || "worker error")); delete waiting[k]; }); worker = null; };
            }
            var id = nextId++;
            return new Promise(function (resolve, reject) {
              waiting[id] = { resolve: resolve, reject: reject, onProgress: onProgress };
              worker.postMessage(Object.assign({ id: id, cmd: cmd }, data), transfer || []);
            });
          };
        }
        var call = workerCaller(WORKER_SRC);

        // ---- what Auto sync listens to ----
        // "quick": keeps the part of the stereo mix that is the same in both speakers (lead vocals are mixed there).
        // "off": the whole song (default). (An AI vocal separator was tried here; on real songs it heard about as many
        // words as the whole song, at ~3x the time and a ~180 MB download, so it was removed.)
        function sepMode() { try { if (localStorage.getItem("runMusicSep") === "quick") return "quick"; } catch (e) {} return "off"; }
        try { if (window.caches) caches.delete("run-music-models"); } catch (e) {} // frees the old AI separator download

        // In-place radix-2 FFT (n a power of two); inv = inverse, scaled by 1/n.
        function fft(re, im, inv) {
          var n = re.length, i, j, k, len, t;
          for (i = 1, j = 0; i < n; i++) {
            var bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
            if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
          }
          for (len = 2; len <= n; len <<= 1) {
            var half = len >> 1, ang = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
            for (i = 0; i < n; i += len) {
              var cr = 1, ci = 0;
              for (k = 0; k < half; k++) {
                var a = i + k, b = a + half, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
                re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
                t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
              }
            }
          }
          if (inv) for (i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
        }
        // Quick separation: per frequency bin, how alike the left and right channels are (1 = identical, i.e. mixed
        // in the centre like a lead vocal; 0 or below = only on one side, or wide stereo). Bins are kept by that
        // likeness cubed. Both channels go through one FFT (left = real part, right = imaginary part).
        async function centerVocals(L, R, status) {
          var n = L.length, side = 0, mid = 0, i, q;
          for (i = 0; i < n; i += 4) { var s = L[i] - R[i], m = L[i] + R[i]; side += s * s; mid += m * m; }
          if (side < mid * 1e-4) return null; // mono: both channels the same, nothing to separate
          var N = 1024, H = 256, win = new Float32Array(N), out = new Float32Array(n);
          var re = new Float32Array(N), im = new Float32Array(N), gr = new Float32Array(N), gi = new Float32Array(N);
          for (i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
          for (var p0 = H - N, f = 0; p0 < n; p0 += H, f++) {
            for (i = 0; i < N; i++) { q = p0 + i; var ok = q >= 0 && q < n; re[i] = ok ? L[q] * win[i] : 0; im[i] = ok ? R[q] * win[i] : 0; }
            fft(re, im, false);
            for (var k = 0; k < N; k++) {
              var k2 = (N - k) & (N - 1), zr = re[k], zi = im[k], zr2 = re[k2], zi2 = im[k2];
              var xr = (zr + zr2) / 2, xi = (zi - zi2) / 2, yr = (zi + zi2) / 2, yi = (zr2 - zr) / 2; // left X, right Y
              var c = 2 * (xr * yr + xi * yi) / (xr * xr + xi * xi + yr * yr + yi * yi + 1e-12), g = c > 0 ? c * c * c : 0;
              gr[k] = g * (xr + yr) / 2; gi[k] = g * (xi + yi) / 2;
            }
            fft(gr, gi, true);
            for (i = 0; i < N; i++) { q = p0 + i; if (q >= 0 && q < n) out[q] += gr[i] * win[i] / 1.5; } // Hann² at 75% overlap sums to 1.5
            if ((f & 1023) === 1023) { status("Separating the singer from the music (quick)… " + Math.round(p0 / n * 100) + "%"); await new Promise(function (r) { setTimeout(r, 0); }); }
          }
          return out;
        }

        // Decode, then 16 kHz for Whisper, band-limited to the voice range (cuts bass and hiss).
        async function decodeSong(blob) { return new OfflineAudioContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer()); }
        async function render16k(ab, channels) {
          var sr = 16000, oac = new OfflineAudioContext(channels, Math.max(1, Math.ceil(ab.duration * sr)), sr);
          var src = oac.createBufferSource(); src.buffer = ab;
          var hp = oac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 120;
          var lp = oac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 7000;
          src.connect(hp); hp.connect(lp); lp.connect(oac.destination); src.start();
          var out = await oac.startRendering(), ch = [];
          for (var c = 0; c < channels; c++) ch.push(out.getChannelData(c));
          return ch;
        }
        // Song -> { pcm (16 kHz mono of what Whisper should hear), source: "quick" | "mix", note }.
        // The last song's result is kept in memory, so syncing it again skips the separation.
        var vocCache = {};
        async function prepare(track, status) {
          var mode = sepMode();
          if (vocCache.blob === track.blob && vocCache.mode === mode) return vocCache;
          status("Reading the song…");
          var ab = await decodeSong(track.blob), out = null, note = "";
          if (mode === "quick") {
            status("Separating the singer from the music (quick)…");
            var st = ab.numberOfChannels > 1 ? await render16k(ab, 2) : null, cv = st ? await centerVocals(st[0], st[1], status) : null;
            if (cv) out = { pcm: cv, source: "quick" };
            else note = "The song is mono, so the singer could not be separated.";
          }
          if (!out) out = { pcm: (await render16k(ab, 1))[0], source: "mix" };
          var sum = 0, cnt = 0; for (var i = 0; i < out.pcm.length; i += 8) { sum += out.pcm[i] * out.pcm[i]; cnt++; }
          out.rms = Math.sqrt(sum / Math.max(1, cnt)); out.duration = ab.duration; out.mode = mode; out.note = note; out.blob = track.blob;
          vocCache = out;
          return out;
        }
        // Whisper invents words ("Thank you.") in silence; with the singer separated, instrumental parts are near
        // silent, so pieces much quieter than the song overall are skipped.
        function quiet(slice, minRms) {
          if (!minRms) return false;
          var s = 0, c = 0; for (var i = 0; i < slice.length; i += 8) { s += slice[i] * slice[i]; c++; }
          return Math.sqrt(s / Math.max(1, c)) < minRms;
        }

        // Overlapping 30 s windows (Whisper's input size); each window keeps the words that start in its middle part,
        // so words cut at a window edge are taken from the neighbouring window instead.
        var WIN = 30, HOP = 26, EDGE = 2;
        async function transcribe(pcm, duration, status, model, language, label, minRms) {
          var sr = 16000, words = [], n = Math.max(1, Math.ceil(Math.max(0, duration - (WIN - HOP)) / HOP));
          for (var k = 0; k < n; k++) {
            var s0 = k * HOP, s1 = Math.min(duration, s0 + WIN);
            status(label + Math.round(k / n * 100) + "%");
            var slice = pcm.slice(Math.floor(s0 * sr), Math.floor(s1 * sr));
            if (quiet(slice, minRms)) continue;
            var res = await call("words", { audio: slice, offset: s0, model: model, language: language, device: device }, null, [slice.buffer]);
            var lo = k === 0 ? -1 : s0 + EDGE, hi = k === n - 1 ? Infinity : s0 + HOP + EDGE;
            dedupeLoops(res.words || []).forEach(function (w) { if (w.s >= lo && w.s < hi) words.push(w); });
          }
          words.sort(function (a, b) { return a.s - b.s; });
          return words;
        }

        // Whisper sometimes gets stuck repeating a phrase on music (a "loop") with made-up timestamps. Runs where the
        // same 1-8 word phrase repeats more than 4 times back to back are cut down to 4.
        function dedupeLoops(ws) {
          var out = ws.slice(), changed = true;
          while (changed) {
            changed = false;
            for (var L = 1; L <= 8 && !changed; L++) {
              for (var i = 0; i + L * 5 <= out.length && !changed; i++) {
                var key = function (k) { return out.slice(k, k + L).map(function (w) { return norm(w.w); }).join(" "); };
                var k0 = key(i), reps = 1;
                while (i + (reps + 1) * L <= out.length && key(i + reps * L) === k0) reps++;
                if (reps > 4) { out.splice(i + 4 * L, (reps - 4) * L); changed = true; }
              }
            }
          }
          return out;
        }

        // ---- matching lyrics to the heard words ----
        function norm(s) {
          return String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
            .replace(/[’'`]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
        }
        function lev(a, b) {
          if (a === b) return 0; var m = a.length, n = b.length; if (!m) return n; if (!n) return m;
          var p = new Array(n + 1), c = new Array(n + 1), i, j;
          for (j = 0; j <= n; j++) p[j] = j;
          for (i = 1; i <= m; i++) { c[0] = i; for (j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); var t = p; p = c; c = t; }
          return p[n];
        }
        function sim(a, b) { if (a === b) return 1; var L = Math.max(a.length, b.length); return L ? 1 - lev(a, b) / L : 0; }

        // Global alignment (Needleman-Wunsch) of lyric words to heard words. Similar words (sung slang, mishearings)
        // still match; extra heard words (ad-libs, background vocals) and unheard lyric words are skipped.
        function align(lyricWords, heard) {
          var n = lyricWords.length, m = heard.length, GAP_L = 1.0, GAP_H = 0.55, GAP_OPT = 0.2;
          var W = m + 1, D = new Float32Array((n + 1) * W), B = new Uint8Array((n + 1) * W);
          for (var i = 1; i <= n; i++) { D[i * W] = D[(i - 1) * W] + (lyricWords[i - 1].opt ? GAP_OPT : GAP_L); B[i * W] = 1; }
          for (var j = 1; j <= m; j++) { D[j] = j * GAP_H; B[j] = 2; }
          for (i = 1; i <= n; i++) {
            var a = lyricWords[i - 1].n;
            for (j = 1; j <= m; j++) {
              var sv = sim(a, heard[j - 1].n), cost = sv >= 0.99 ? 0 : sv >= 0.6 ? 0.35 : 1.4;
              var d = D[(i - 1) * W + j - 1] + cost, u = D[(i - 1) * W + j] + (lyricWords[i - 1].opt ? GAP_OPT : GAP_L), l = D[i * W + j - 1] + GAP_H;
              var best = d, code = sv >= 0.6 ? 0 : 3;
              if (u < best) { best = u; code = 1; }
              if (l < best) { best = l; code = 2; }
              // one lyric word sung/heard as two ("snowman" <- "snow" + "man")
              if (j >= 2) { var s2 = sim(a, heard[j - 2].n + heard[j - 1].n); if (s2 >= 0.75) { var v = D[(i - 1) * W + j - 2] + (s2 >= 0.99 ? 0.05 : 0.4); if (v < best) { best = v; code = 4; } } }
              // two lyric words heard as one ("snow man" <- "snowman")
              if (i >= 2) { var s3 = sim(lyricWords[i - 2].n + a, heard[j - 1].n); if (s3 >= 0.75) { var v2 = D[(i - 2) * W + j - 1] + (s3 >= 0.99 ? 0.05 : 0.4); if (v2 < best) { best = v2; code = 5; } } }
              D[i * W + j] = best; B[i * W + j] = code;
            }
          }
          var match = new Array(n).fill(-1); i = n; j = m;
          while (i > 0 || j > 0) {
            var b = B[i * W + j];
            if (b === 4 && i > 0 && j > 1) { match[i - 1] = j - 2; i--; j -= 2; }
            else if (b === 5 && i > 1 && j > 0) { match[i - 2] = j - 1; i -= 2; j--; }
            else if (i > 0 && j > 0 && (b === 0 || b === 3)) { if (b === 0) match[i - 1] = j - 1; i--; j--; }
            else if (i > 0 && (b === 1 || j === 0)) i--;
            else j--;
          }
          return match;
        }

        // Singing time of a word ~ its syllables (vowel groups); CJK/kana count per character.
        function weight(raw) {
          var cjk = (raw.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) || []).length;
          var v = (norm(raw).match(/[aeiouy]+/g) || []).length;
          return Math.max(1, v + cjk);
        }
        function buildLrc(lines, heard, duration, extra) {
          // lyric words with their line and character position
          var lw = [];
          // Words in (parentheses) are ad-libs/background vocals and words like 'one are echoes: speech recognition
          // usually does not write those down, so they may go unheard without counting as a miss.
          lines.forEach(function (line, li) {
            var re = /\S+/g, m, depth = 0;
            while ((m = re.exec(line))) {
              var raw = m[0], opens = (raw.match(/\(/g) || []).length, closes = (raw.match(/\)/g) || []).length;
              var opt = depth > 0 || opens > 0 || /^['’]/.test(raw);
              depth = Math.max(0, depth + opens - closes);
              var n = norm(raw); if (n) n.split(" ").forEach(function (p) { lw.push({ n: p, li: li, at: m.index, raw: raw, opt: opt }); });
            }
          });
          var hw = heard.map(function (h) { return { n: norm(h.w).replace(/ /g, ""), s: h.s, e: h.e }; }).filter(function (h) { return h.n; });
          var match = align(lw, hw);
          var matched = match.filter(function (x) { return x >= 0; }).length;
          // word times: matched words take the heard time; unmatched ones are interpolated between neighbours
          var times = lw.map(function (w, k) { return match[k] >= 0 ? hw[match[k]].s : null; });
          if (extra) times = times.map(function (t, k) { return t != null ? t : extra[k]; }); // second pass fills the gaps
          var known = []; times.forEach(function (t, k) { if (t != null) known.push(k); });
          if (!known.length) return null;
          for (var k = 0; k < times.length; k++) {
            if (times[k] != null) continue;
            var a = -1, b = -1;
            for (var q = k - 1; q >= 0; q--) if (times[q] != null && known.indexOf(q) >= 0) { a = q; break; }
            for (q = k + 1; q < times.length; q++) if (known.indexOf(q) >= 0) { b = q; break; }
            if (a >= 0 && b >= 0) { // spread the unheard words between the two heard ones by syllables
              var tot = 0, upto = 0;
              for (var z = a; z < b; z++) { tot += weight(lw[z].raw); if (z < k) upto += weight(lw[z].raw); }
              times[k] = times[a] + (times[b] - times[a]) * upto / tot;
            }
            else if (a >= 0) times[k] = Math.min(duration, times[a] + 0.35 * (k - a));
            else times[k] = Math.max(0, times[b] - 0.35 * (b - k));
          }
          // keep everything in order and at least 50 ms apart
          for (k = 1; k < times.length; k++) if (times[k] < times[k - 1] + 0.05) times[k] = times[k - 1] + 0.05;
          var out = [], fmt = function (t) { t = Math.max(0, t); var mm = Math.floor(t / 60), ss = t - mm * 60; return (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss.toFixed(2); };
          // Each line, then an empty "♪" line where the singing stops for more than 2.5 s (instrumental parts): the
          // last word's end comes from the recogniser when it was heard, else start + 0.6 s.
          var built = [];
          lines.forEach(function (line, li) {
            var idx = []; lw.forEach(function (w, k) { if (w.li === li) idx.push(k); });
            if (!idx.length) return;
            var start = times[idx[0]], body = "", last = 0, seenAt = {};
            idx.forEach(function (k) { var w = lw[k]; if (seenAt[w.at]) return; seenAt[w.at] = 1; body += line.slice(last, w.at) + "<" + fmt(times[k]) + ">" + w.raw; last = w.at + w.raw.length; });
            body += line.slice(last);
            var lk = idx[idx.length - 1], end = match[lk] >= 0 ? Math.max(hw[match[lk]].e, times[lk] + 0.15) : times[lk] + 0.6;
            built.push({ start: start, end: Math.min(end, times[lk] + 3), text: "[" + fmt(start) + "]" + body });
          });
          built.forEach(function (b, i) {
            out.push(b.text);
            var nextStart = i + 1 < built.length ? built[i + 1].start : duration;
            if (nextStart - b.end > 2.5) out.push("[" + fmt(b.end + 0.4) + "]");
          });
          var heardCount = 0, total = 0;
          lw.forEach(function (w, k) { var hit = match[k] >= 0 || (extra && extra[k] != null); if (hit) heardCount++; if (hit || !w.opt) total++; });
          return { lrc: out.join("\n"), matched: heardCount, total: total, times: lw.map(function (w, k) { return match[k] >= 0 ? hw[match[k]].s : (extra && extra[k] != null ? extra[k] : null); }) };
        }

        // No lyrics loaded: lines from the heard words, split at pauses (> 0.7 s) or every 9 words.
        function linesFromHeard(heard) {
          var out = [], cur = [], fmt = function (t) { t = Math.max(0, t); var mm = Math.floor(t / 60), ss = t - mm * 60; return (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss.toFixed(2); };
          function flush() { if (!cur.length) return; out.push("[" + fmt(cur[0].s) + "]" + cur.map(function (w) { return "<" + fmt(w.s) + ">" + w.w; }).join(" ")); cur = []; }
          heard.forEach(function (w, k) { if (cur.length && (w.s - heard[k - 1].e > 0.7 || cur.length >= 9)) flush(); cur.push(w); });
          flush();
          return out.join("\n");
        }

        // Stretches of the song where lyric words were not heard: from the last heard word before a run of 2+ missed
        // words to the first heard word after it (plus a little margin), merged and cut into <= 28 s pieces.
        function missedRanges(times, duration) {
          var out = [], k = 0, n = times.length;
          while (k < n) {
            if (times[k] != null) { k++; continue; }
            var s = k; while (k < n && times[k] == null) k++;
            // every missed word is re-listened (fast rap mostly misses single words)
            var a = 0, b = duration;
            for (var q = s - 1; q >= 0; q--) if (times[q] != null) { a = times[q]; break; }
            if (k < n) b = times[k] + 0.3;
            out.push([Math.max(0, a - 1), Math.min(duration, b + 1)]);
          }
          out.sort(function (x, y) { return x[0] - y[0]; });
          var merged = [];
          out.forEach(function (r) { var l = merged[merged.length - 1]; if (l && r[0] <= l[1] + 1) l[1] = Math.max(l[1], r[1]); else merged.push(r.slice()); });
          var pieces = [];
          merged.forEach(function (r) { for (var x = r[0]; x < r[1]; x += 26) pieces.push([x, Math.min(r[1], x + 28)]); });
          return pieces;
        }
        async function transcribeRanges(pcm, ranges, status, model, language, minRms) {
          var sr = 16000, words = [];
          for (var k = 0; k < ranges.length; k++) {
            status("Listening closely to the missed parts… " + Math.round(k / ranges.length * 100) + "%");
            var s0 = ranges[k][0], slice = pcm.slice(Math.floor(s0 * sr), Math.floor(ranges[k][1] * sr));
            if (quiet(slice, minRms)) continue;
            var res = await call("words", { audio: slice, offset: s0, model: model, language: language, device: device }, null, [slice.buffer]);
            dedupeLoops(res.words || []).forEach(function (w) { words.push(w); });
          }
          return words;
        }

        // Language from the lyrics' letters (Whisper otherwise guesses per 30 s chunk and can switch language mid-song).
        function lyricLanguage(lines) {
          var s = lines.join(" "), lat = (s.match(/[A-Za-z]/g) || []).length, kana = (s.match(/[\u3040-\u30ff]/g) || []).length,
              han = (s.match(/[\u3400-\u9fff]/g) || []).length, hang = (s.match(/[\uac00-\ud7af]/g) || []).length, tot = lat + kana + han + hang;
          if (!tot) return null;
          if (lat / tot >= 0.6) return "english";
          if (kana / tot >= 0.2) return "japanese";
          if (hang / tot >= 0.5) return "korean";
          if (han / tot >= 0.5) return "chinese";
          return null;
        }
        async function load(name, status) {
          await pickDevice();
          var what = (name === "small" ? "accurate " : "") + "speech model";
          var once = function () {
            var files = {};
            status("Getting the " + what + " ready…");
            return call("load", { model: MODELS[name], device: device, dtype: DTYPE[device] }, function (p) {
              files[p.file] = p;
              var L = 0, T = 0; Object.keys(files).forEach(function (f) { L += files[f].loaded; T += files[f].total; });
              status("Downloading the " + what + "… " + Math.round(L / T * 100) + "% of ~" + MB[device][name] + " MB (only the first time)");
            });
          };
          try { await once(); }
          catch (e) { if (device !== "webgpu") throw e; device = "wasm"; await once(); } // graphics card failed: use the CPU
        }
        async function run(track, lyricLines, status) {
          var a = await prepare(track, status);
          var r = await listen(track, lyricLines, status, a);
          r.source = a.source; r.sepNote = a.note;
          return r;
        }
        async function listen(track, lyricLines, status, a) {
          var language = lyricLanguage(lyricLines), minRms = a.source === "mix" ? 0 : a.rms * 0.08;
          await load("base", status);
          var heard = track.asrBase && track.asrLang === language && track.asrSrc === a.source ? track.asrBase
            : await transcribe(a.pcm, a.duration, status, MODELS.base, language, a.source === "mix" ? "Listening to the song… " : "Listening to the singer… ", minRms);
          track.asrBase = heard; track.asrLang = language; track.asrSrc = a.source; // kept so re-syncing the same song is quicker
          if (!lyricLines.length) { if (!heard.length) throw new Error("No singing was recognised in this song."); return { lrc: linesFromHeard(heard), generated: true }; }
          var r = heard.length ? buildLrc(lyricLines, heard, a.duration) : null;
          if (r && r.matched / r.total >= 0.92) return r;
          // Second pass: the larger model re-listens only to the stretches where words were missed (fast rap,
          // effects, slowed vocals); its words replace the first pass's words there, then everything is matched again.
          var ranges = r ? missedRanges(r.times, a.duration) : [[0, a.duration]];
          if (!r) ranges = []; for (var x = 0; !r && x < a.duration; x += 26) ranges.push([x, Math.min(a.duration, x + 28)]);
          if (!ranges.length) return r;
          await load("small", status);
          var extra = await transcribeRanges(a.pcm, ranges, status, MODELS.small, language, minRms);
          var inRange = function (tm) { return ranges.some(function (g) { return tm >= g[0] && tm < g[1]; }); };
          var combined = heard.concat(extra.filter(function (w) { return inRange(w.s); })); // both passes' words: the matcher picks
          combined.sort(function (p, q) { return p.s - q.s; });
          // overlapping pieces can hear the same word twice: drop a word if the same one was heard within 0.25 s
          var uniq = []; combined.forEach(function (w) { for (var q = uniq.length - 1; q >= 0 && w.s - uniq[q].s < 0.4; q--) if (norm(uniq[q].w) === norm(w.w)) return; uniq.push(w); });
          var r2 = uniq.length ? buildLrc(lyricLines, uniq, a.duration) : null;
          var best = r2 && (!r || r2.matched >= r.matched) ? r2 : r;
          if (!best) throw new Error("No singing was recognised in this song.");
          return best;
        }
        [].forEach.call(document.querySelectorAll('input[name="rm-sep"]'), function (r) {
          r.checked = r.value === sepMode();
          r.onchange = function () { try { localStorage.setItem("runMusicSep", this.value); } catch (e) {} };
        });
        // The separated singing (16 kHz) of the last synced song, for the lyrics editor's waveform; null if none.
        function cachedVocals(blob) { return vocCache.blob === blob && vocCache.source !== "mix" ? vocCache.pcm : null; }
        return { run: run, prepare: prepare, cachedVocals: cachedVocals, centerVocals: centerVocals, sepMode: sepMode, missedRanges: missedRanges, dedupeLoops: dedupeLoops, buildLrc: buildLrc, align: align, norm: norm, linesFromHeard: linesFromHeard };
      })();
    </script>
    <script>
      // Run Music mod. window.portRunMusic is driven by the game's Settings (Plugins/WebGL/PortRunMusic.jslib):
      //   Run Music (Game soundtrack / My music), Karaoke (off/on), Run Music songs [Manage songs].
      (function () {
        var $ = function (id) { return document.getElementById(id); };
        var panel = $("rm-panel"), list = $("rm-list"), now = $("rm-now"), kara = $("rm-karaoke"), status = $("rm-status");
        var karaCur = kara.querySelector(".cur"), karaNxt = kara.querySelector(".nxt");
        var audio = new Audio(); audio.preload = "auto";
        var tracks = [], cur = -1, url = null, lyr = null, lyrIdx = -2, chars = [], lit = 0, nowTimer = 0, lyrFor = null, db = null, busy = false;
        var S = { src: "game", vol: 0.8, shuffle: false, kara: false, bg: "glass", kx: 50, ky: 85 };
        try {
          var saved = JSON.parse(localStorage.getItem("runMusic") || "{}");
          S.vol = saved.vol != null ? saved.vol : S.vol; S.shuffle = !!saved.shuffle;
          if (saved.bg === "none" || saved.bg === "glass") S.bg = saved.bg;
          if (isFinite(saved.kx) && isFinite(saved.ky)) { S.kx = Math.max(5, Math.min(95, +saved.kx)); S.ky = Math.max(5, Math.min(95, +saved.ky)); }
        } catch (e) {}
        if (window.portRunMusicPending) { if (window.portRunMusicPending.src) S.src = window.portRunMusicPending.src; if (window.portRunMusicPending.kara != null) S.kara = window.portRunMusicPending.kara; }
        function save() { try { localStorage.setItem("runMusic", JSON.stringify({ vol: S.vol, shuffle: S.shuffle, bg: S.bg, kx: S.kx, ky: S.ky })); } catch (e) {} }
        function applyLook() {
          kara.classList.toggle("nobg", S.bg === "none");
          kara.style.setProperty("--kx", S.kx + "%"); kara.style.setProperty("--ky", S.ky + "%");
          [].forEach.call(document.querySelectorAll('input[name="rm-bg"]'), function (r) { r.checked = r.value === S.bg; });
        }
        function unity(method, v) { try { if (window.unityInstance) window.unityInstance.SendMessage("PortRunMusic", method, v); } catch (e) {} }

        // ---- storage (IndexedDB): one song per transaction, awaited, so adding many files never blocks ----
        function openDb() {
          return new Promise(function (res) {
            try {
              var r = indexedDB.open("run-music", 1);
              r.onupgradeneeded = function () { r.result.createObjectStore("tracks", { keyPath: "id" }); };
              r.onsuccess = function () { db = r.result; res(); };
              r.onerror = function () { res(); };
            } catch (e) { res(); }
          });
        }
        function tx(mode, fn) {
          return new Promise(function (res) {
            if (!db) return res();
            try {
              var x = db.transaction("tracks", mode), req = fn(x.objectStore("tracks"));
              x.oncomplete = function () { res(req && req.result); };
              x.onerror = x.onabort = function () { res(); };
            } catch (e) { res(); }
          });
        }
        function put(t) { return tx("readwrite", function (s) { return s.put(t); }); }
        function del(id) { return tx("readwrite", function (s) { return s.delete(id); }); }
        function all() { return tx("readonly", function (s) { return s.getAll(); }); }
        function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

        // ---- lyrics ----
        // .lrc: [mm:ss.xx] per line, optional <mm:ss.xx> word times (enhanced LRC), optional [offset:+/-ms]
        // (positive offset = lyrics earlier, as in the LRC format). Plain text: lines only, spread over the song
        // until they are timed with the Sync tool.
        var TAG = /\[(\d+):(\d+(?:[.:]\d+)?)\]/g, WORD = /<(\d+):(\d+(?:[.:]\d+)?)>/g;
        function sec(m, s) { s = String(s); var i = s.indexOf(":"); if (i >= 0) s = s.slice(0, i) + "." + s.slice(i + 1); return +m * 60 + parseFloat(s); }
        function parseLyrics(text) {
          text = String(text || "").replace(/\r/g, "");
          var off = 0, mo = /\[offset:\s*([+-]?\d+)\s*\]/i.exec(text); if (mo) off = +mo[1] / 1000;
          var out = [];
          text.split("\n").forEach(function (line) {
            var times = [], m; TAG.lastIndex = 0;
            while ((m = TAG.exec(line))) times.push(sec(m[1], m[2]));
            if (!times.length) return;
            var body = line.replace(TAG, ""), words = [], wm, last = 0, plain = "";
            WORD.lastIndex = 0;
            while ((wm = WORD.exec(body))) { plain += body.slice(last, wm.index); words.push({ t: sec(wm[1], wm[2]) - off, at: plain.length }); last = wm.index + wm[0].length; }
            plain += body.slice(last);
            var lead = plain.length - plain.replace(/^\s+/, "").length; plain = plain.trim();
            words.forEach(function (w) { w.at = Math.max(0, Math.min(plain.length, w.at - lead)); });
            times.forEach(function (tm) { out.push({ t: tm - off, s: plain, w: words.length ? words : null }); });
          });
          if (out.length) return { synced: true, lines: out.sort(function (a, b) { return a.t - b.t; }) };
          var plainL = text.split("\n").map(function (s) { return s.trim(); }).filter(function (s) { return s && !/^\[[a-z]+:.*\]$/i.test(s); });
          return plainL.length ? { synced: false, lines: plainL.map(function (s) { return { t: 0, s: s }; }) } : null;
        }
        function plainLines(text) { var l = parseLyrics(text); return l ? l.lines.map(function (x) { return x.s; }).filter(Boolean) : []; }
        function spread(l) { // un-timed text: evenly over the song once its length is known
          if (l.synced || !isFinite(audio.duration) || !audio.duration || l._dur === audio.duration) return;
          var n = l.lines.length, start = Math.min(8, audio.duration * 0.05), span = Math.max(1, audio.duration - start - 4);
          l.lines.forEach(function (x, i) { x.t = start + span * i / n; }); l._dur = audio.duration;
        }
        function fmt(t) { t = Math.max(0, t); var m = Math.floor(t / 60), s = t - m * 60; return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s.toFixed(2); }

        // ---- precise clock: audio.currentTime only changes every ~15-250 ms depending on the browser, so the
        //      time between changes is filled in with performance.now() (karaoke stays on the beat, not jumpy) ----
        var clk = { ct: -1, at: 0 };
        function songTime() {
          var ct = audio.currentTime, ms = performance.now();
          if (ct !== clk.ct || audio.paused || audio.seeking) { clk.ct = ct; clk.at = ms; return ct; }
          return ct + Math.min(0.25, (ms - clk.at) / 1000 * (audio.playbackRate || 1));
        }

        // ---- song list ----
        function setStatus(s) { status.textContent = s || ""; }
        function mk(txt, title, fn) { var b = document.createElement("button"); b.textContent = txt; b.title = title; b.onclick = fn; return b; }
        function render() {
          list.innerHTML = "";
          tracks.forEach(function (t, i) {
            var li = document.createElement("li"); if (i === cur) li.className = "cur";
            var nm = document.createElement("span"); nm.className = "nm"; nm.textContent = (i === cur && !audio.paused ? "♪ " : "") + t.name;
            nm.title = "Play " + t.name; nm.onclick = function () { play(i, true); }; li.appendChild(nm);
            if (t.lyrics) { var l = parseLyrics(t.lyrics), b = document.createElement("span"); b.className = "badge" + (l && l.synced ? "" : " text"); b.textContent = l && l.synced ? "synced lyrics" : "text lyrics"; li.appendChild(b); }
            li.appendChild(mk("Lyrics", "Load lyrics (.lrc or .txt)", function () { lyrFor = t; $("rm-lyrfile").value = ""; $("rm-lyrfile").click(); }));
            var ab = mk(autoBusy === t ? "Syncing…" : "Auto sync", t.lyrics ? "Listen to the song and time the lyrics automatically" : "Listen to the song and write timed lyrics from what is sung", function () { autoSync(t); });
            ab.className = "pink"; ab.disabled = !!autoBusy; li.appendChild(ab);
            if (t.lyrics) {
              var eb = mk("Edit", "See the song's waveform and drag the lyrics to where they are sung", function () { openEditor(t); });
              eb.disabled = !!autoBusy; li.appendChild(eb);
              li.appendChild(mk("Manual sync", "Time the lyrics yourself: press Space as each line starts", function () { startSync(t); }));
              li.appendChild(mk("−", "Lyrics 0.1 s earlier", function () { nudge(t, -0.1); }));
              var o = document.createElement("span"); o.className = "off"; o.textContent = ((t.off || 0) > 0 ? "+" : "") + (t.off || 0).toFixed(1) + " s"; li.appendChild(o);
              li.appendChild(mk("+", "Lyrics 0.1 s later", function () { nudge(t, 0.1); }));
            }
            li.appendChild(mk("✕", "Remove song", function () { remove(i); }));
            list.appendChild(li);
          });
          if (!tracks.length) { var e = document.createElement("li"); e.innerHTML = '<span class="hint">No songs yet. Press "+ Add songs".</span>'; list.appendChild(e); }
          $("rm-play").textContent = audio.paused ? "▶" : "⏸";
          $("rm-shuffle").checked = S.shuffle; $("rm-vol").value = S.vol; $("rm-add").disabled = busy;
        }
        function nudge(t, d) { t.off = Math.round(((t.off || 0) + d) * 10) / 10; put(t); lyrIdx = -2; render(); }
        function toast(s) { now.textContent = "♪ " + s; now.classList.add("show"); clearTimeout(nowTimer); nowTimer = setTimeout(function () { now.classList.remove("show"); }, 3500); }

        // ---- playback ----
        function play(i, user) {
          if (!tracks.length) return;
          if (user && S.src !== "mine") setStatus('Preview. Set "Run Music" to "My music" in Settings to replace the game music during runs.');
          cur = (i + tracks.length) % tracks.length;
          var t = tracks[cur];
          if (url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(t.blob); audio.src = url; audio.volume = S.vol; clk.ct = -1;
          lyr = t.lyrics ? parseLyrics(t.lyrics) : null; lyrIdx = -2;
          audio.play().then(function () { toast(t.name); }).catch(function () {});
          unity("SetGameMusicMuted", 1); render();
        }
        function next() { if (!tracks.length) return; play(S.shuffle && tracks.length > 1 ? (cur + 1 + Math.floor(Math.random() * (tracks.length - 1))) % tracks.length : cur + 1); }
        function prev() { if (audio.currentTime > 3) { audio.currentTime = 0; return; } play(cur - 1); }
        function stop() { audio.pause(); unity("SetGameMusicMuted", 0); render(); }
        function remove(i) {
          var t = tracks[i]; del(t.id); tracks.splice(i, 1);
          if (i === cur) { audio.pause(); cur = -1; lyr = null; if (S.src === "mine" && tracks.length) play(i); else unity("SetGameMusicMuted", 0); }
          else if (i < cur) cur--;
          render();
        }
        audio.addEventListener("ended", function () { if (sync.on) return finishSync(); if (ed.on) return; if (S.src === "mine") next(); else stop(); });
        audio.addEventListener("play", render); audio.addEventListener("pause", render);
        audio.addEventListener("seeked", function () { clk.ct = -1; lyrIdx = -2; });
        audio.addEventListener("error", function () { if (S.src === "mine" && tracks.length > 1) setTimeout(next, 500); });

        // ---- karaoke (glass card). Each letter is its own span, so the sung part stays exact even when a long line
        //      wraps onto two rows; letters light up in a pink-to-gold gradient across the line. ----
        function drawLine(text) {
          karaCur.innerHTML = ""; chars = []; lit = 0;
          var s = text || "♪", n = s.length;
          for (var k = 0; k < n; k++) {
            var c = document.createElement("span"); c.className = "ch"; c.textContent = s[k];
            var f = n > 1 ? k / (n - 1) : 0; // pink #ff5fa2 -> gold #ffd36e
            c.style.setProperty("--c", "rgb(255," + Math.round(95 + (211 - 95) * f) + "," + Math.round(162 + (110 - 162) * f) + ")");
            karaCur.appendChild(c); chars.push(c);
          }
          karaCur.classList.remove("pop"); void karaCur.offsetWidth; karaCur.classList.add("pop");
        }
        function light(count) { // light the first `count` letters (only touching letters that change)
          count = Math.max(0, Math.min(chars.length, count));
          for (var k = lit; k < count; k++) chars[k].classList.add("on");
          for (var j = count; j < lit; j++) chars[j].classList.remove("on");
          lit = count;
        }
        function tick() {
          // While the lyrics editor is open the lyrics always show as the song plays (with the edits), Karaoke on or off.
          var t = tracks[cur], show = !!((S.kara || ed.on) && lyr && t && !audio.paused && !sync.on), editing = isOpen() && !sync.on && !ed.on;
          kara.classList.toggle("on", show || editing); kara.classList.toggle("edit", editing);
          if (editing && !show) { // preview so the lyrics can be placed even when nothing is playing
            if (lyrIdx !== -3) { lyrIdx = -3; drawLine("Your lyrics show here"); light(6); karaNxt.textContent = "Drag to move"; }
          }
          if (show) {
            spread(lyr);
            var tm = songTime() - (ed.on ? 0 : (t.off || 0)), L = lyr.lines, i = -1; // the editor's times include the offset
            for (var k = 0; k < L.length; k++) { if (L[k].t <= tm) i = k; else break; }
            // When a line has been sung and the next one is far away (instrumental part), show "♪" until the next
            // line instead of keeping the old line lit. A line's end: its last word + about one word's length
            // (word-timed .lrc), or ~0.09 s per letter for line-timed lyrics.
            var gap = false, lineEnd = 0;
            if (i >= 0 && L[i].s) {
              var ln = L[i], nextT = L[i + 1] ? L[i + 1].t : (isFinite(audio.duration) ? audio.duration : Infinity);
              if (ln.w && ln.w.length) {
                var ws = ln.w, avg = ws.length > 1 ? (ws[ws.length - 1].t - ws[0].t) / (ws.length - 1) : 0.5;
                lineEnd = ws[ws.length - 1].t + Math.max(0.4, Math.min(1.5, avg * 1.5));
              } else lineEnd = ln.t + Math.max(1.5, ln.s.length * 0.09);
              gap = nextT - lineEnd > 2.5 && tm > lineEnd + 0.4;
            }
            var key = gap ? "g" + i : i;
            if (key !== lyrIdx) {
              lyrIdx = key;
              if (gap) { drawLine(""); karaNxt.textContent = L[i + 1] ? L[i + 1].s : ""; }
              else { drawLine(i >= 0 ? L[i].s : ""); karaNxt.textContent = L[i + 1] ? L[i + 1].s : ""; }
            }
            if (i >= 0 && !gap) {
              var line = L[i], n = line.s.length, end = L[i + 1] ? L[i + 1].t : (isFinite(audio.duration) ? audio.duration : line.t + 4), pos;
              if (lineEnd && lineEnd < end) end = lineEnd; // the line finishes lighting when it is sung, not at the next line
              if (line.w && line.w.length) { // word timing: each word lights across its own time span
                var w = line.w, j = -1;
                for (var q = 0; q < w.length; q++) { if (w[q].t <= tm) j = q; else break; }
                if (j < 0) pos = 0;
                else { var a = w[j].at, b = j + 1 < w.length ? w[j + 1].at : n, ta = w[j].t, tb = j + 1 < w.length ? w[j + 1].t : Math.max(end, ta + 0.2);
                  pos = a + (b - a) * Math.max(0, Math.min(1, (tm - ta) / Math.max(0.01, tb - ta))); }
              } else pos = n * Math.max(0, Math.min(1, (tm - line.t) / Math.max(0.01, end - line.t)));
              light(Math.ceil(pos));
            } else light(0);
          }
          requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);

        // ---- Auto sync (window.portAutoSync): speech recognition in the browser + lyric matching ----
        var autoBusy = null;
        function autoSync(t) {
          if (autoBusy || !window.portAutoSync) return;
          if (sync.on) cancelSync();
          autoBusy = t; render();
          var lines = t.lyrics ? plainLines(t.lyrics) : [];
          window.portAutoSync.run(t, lines, setStatus).then(function (r) {
            t.lyrics = r.lrc; t.off = 0; put(t);
            if (tracks[cur] === t) { lyr = parseLyrics(t.lyrics); lyrIdx = -2; }
            var heardFrom = r.source === "quick" ? " Listened to the singer only." : "";
            setStatus((r.generated ? "Lyrics written from what is sung in " + t.name + " (check them for mistakes)."
              : "Auto-synced " + t.name + ": all " + r.total + " words timed. " + r.matched + " heard in the singing, " + (r.total - r.matched) + " placed between them by syllables (usually within 0.1 s).")
              + heardFrom + (r.sepNote ? " " + r.sepNote : "") + " Press Edit to check it against the waveform.");
          }).catch(function (e) {
            setStatus("Auto sync failed: " + (e && e.message || e) + " (Manual sync still works.)");
          }).then(function () { autoBusy = null; render(); });
        }

        // ---- Sync tool: plays the song from 0:00; Space marks the start of each line; saved as .lrc ----
        var sync = { on: false };
        function startSync(t) {
          var lines = plainLines(t.lyrics); if (!lines.length) return;
          sync = { on: true, t: t, lines: lines, times: [] };
          $("rm-sync").className = "on"; play(tracks.indexOf(t), true); audio.currentTime = 0; drawSync(); panel.focus();
        }
        function drawSync() {
          var k = sync.times.length;
          $("rm-sync-info").textContent = "Line " + Math.min(k + 1, sync.lines.length) + " of " + sync.lines.length + ": press Space the moment it starts";
          $("rm-sync-cur").textContent = sync.lines[k] || "Done";
          $("rm-sync-nxt").textContent = sync.lines[k + 1] ? "Next: " + sync.lines[k + 1] : "";
        }
        var REACTION = 0.15;
        function tap() { if (!sync.on) return; sync.times.push(Math.max(0, songTime() - REACTION)); if (sync.times.length >= sync.lines.length) return finishSync(); drawSync(); }
        function undo() { if (!sync.on || !sync.times.length) return; var t = sync.times.pop(); audio.currentTime = Math.max(0, t - 2); drawSync(); }
        function finishSync() {
          if (!sync.on) return;
          var t = sync.t, n = sync.times.length;
          var lrc = sync.lines.map(function (s, i) { return "[" + fmt(i < n ? sync.times[i] : (isFinite(audio.duration) ? audio.duration : sync.times[n - 1] || 0)) + "]" + s; });
          t.lyrics = lrc.join("\n"); t.off = 0; put(t);
          sync = { on: false }; $("rm-sync").className = ""; lyr = parseLyrics(t.lyrics); lyrIdx = -2;
          setStatus("Lyrics synced for " + t.name + "."); render();
        }
        function cancelSync() { sync = { on: false }; $("rm-sync").className = ""; setStatus("Sync cancelled."); }
        $("rm-sync-tap").onclick = tap; $("rm-sync-undo").onclick = undo; $("rm-sync-cancel").onclick = cancelSync;

        // ---- lyrics position: drag (while the song manager is open) or Top / Middle / Bottom ----
        var drag = null;
        kara.addEventListener("pointerdown", function (e) {
          if (!kara.classList.contains("edit")) return;
          e.preventDefault(); kara.setPointerCapture(e.pointerId);
          drag = { x: e.clientX, y: e.clientY, kx: S.kx, ky: S.ky };
        });
        kara.addEventListener("pointermove", function (e) {
          if (!drag) return;
          var W = window.innerWidth || 1, Hh = window.innerHeight || 1;
          S.kx = Math.max(5, Math.min(95, drag.kx + (e.clientX - drag.x) / W * 100));
          S.ky = Math.max(5, Math.min(95, drag.ky + (e.clientY - drag.y) / Hh * 100));
          applyLook();
        });
        function endDrag() { if (drag) { drag = null; save(); } }
        kara.addEventListener("pointerup", endDrag); kara.addEventListener("pointercancel", endDrag);
        function place(y) { S.kx = 50; S.ky = y; applyLook(); save(); }
        $("rm-pos-top").onclick = function () { place(14); };
        $("rm-pos-mid").onclick = function () { place(50); };
        $("rm-pos-bot").onclick = function () { place(85); };
        [].forEach.call(document.querySelectorAll('input[name="rm-bg"]'), function (r) {
          r.onchange = function () { S.bg = this.value; applyLook(); save(); };
        });
        applyLook();

        // ---- Edit: the song's loudness over time (louder = taller) with the lyric lines on top. Lines and single
        //      words are dragged to where they are sung; the on-screen lyrics show the changes live while playing. ----
        var ed = { on: false }, edBox = $("rm-edit"), edCv = $("rm-ed-cv"), edCx = edCv.getContext("2d"), edText = $("rm-ed-text");
        var ED_TOP = 6, ED_LANE = 30, ED_WAVE = ED_TOP + 2 * ED_LANE + 8, ED_RULER = 18, PEAKS = 100; // peaks per second
        // Loudness (RMS) per 1/100 s, scaled so the loudest moment of the song is 1. RMS rather than the peak sample:
        // loud modern masters hit the peak almost everywhere, which would draw a flat wall.
        function peaksOf(chs, sr) {
          var step = sr / PEAKS, len = chs[0].length, n = Math.ceil(len / step), out = new Float32Array(n), mx = 1e-9;
          for (var b = 0; b < n; b++) {
            var a = Math.floor(b * step), e = Math.min(len, Math.floor((b + 1) * step)), s = 0;
            for (var c = 0; c < chs.length; c++) { var x = chs[c]; for (var i = a; i < e; i++) s += x[i] * x[i]; }
            var r = Math.sqrt(s / Math.max(1, (e - a) * chs.length)); out[b] = r; if (r > mx) mx = r;
          }
          for (b = 0; b < n; b++) out[b] /= mx;
          return out;
        }
        function edX(tm) { return (tm - ed.t0) * ed.pps; }
        function edT(x) { return ed.t0 + x / ed.pps; }
        function edClampView() { ed.t0 = Math.max(0, Math.min(ed.t0, ed.dur - ed.W / ed.pps)); }
        function edSize() {
          var r = edCv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
          edCv.width = Math.max(1, Math.round(r.width * d)); edCv.height = Math.max(1, Math.round(r.height * d));
          ed.W = r.width || 1; ed.H = r.height || 1; ed.d = d;
          ed.minPps = ed.W / Math.max(1, ed.dur); ed.pps = Math.max(ed.minPps, Math.min(400, ed.pps || ed.W / 20)); edClampView();
        }
        window.addEventListener("resize", function () { if (ed.on) edSize(); });
        function edMine() { return tracks[cur] === ed.t; }
        function edLoad() { // make the edited song the one in the player (paused), showing the edited lyrics
          if (!edMine()) { // load without starting it (play() + pause() can lose the race and keep playing)
            audio.pause(); cur = tracks.indexOf(ed.t);
            if (url) URL.revokeObjectURL(url);
            url = URL.createObjectURL(ed.t.blob); audio.src = url; audio.volume = S.vol; clk.ct = -1; render();
          }
          lyr = { synced: true, lines: ed.lines }; lyrIdx = -2;
        }
        function edChanged() { ed.dirty = true; if (edMine()) { lyr = { synced: true, lines: ed.lines }; lyrIdx = -2; } }
        function edSnap() { ed.undo.push(JSON.stringify(ed.lines)); if (ed.undo.length > 200) ed.undo.shift(); }
        function edUndo() { if (!ed.undo.length) return; ed.lines = JSON.parse(ed.undo.pop()); ed.sel = Math.min(ed.sel, ed.lines.length - 1); edChanged(); }
        function edShift(line, d) { line.t += d; if (line.w) line.w.forEach(function (w) { w.t += d; }); }
        // The earliest / latest a line may start, so the lines stay in the order they are sung.
        function edLo(i) { return i > 0 ? ed.lines[i - 1].t + 0.05 : 0; }
        function edHi(i) { var L = ed.lines; return i + 1 < L.length ? L[i + 1].t - 0.05 : ed.dur; }

        async function openEditor(t) {
          if (ed.on || autoBusy) return;
          if (sync.on) cancelSync();
          var l = parseLyrics(t.lyrics); if (!l) return;
          setStatus("Opening the editor for " + t.name + "…");
          var ab;
          try { ab = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await t.blob.arrayBuffer()); }
          catch (e) { setStatus("Could not read " + t.name + ": " + (e && e.message || e)); return; }
          var chs = []; for (var c = 0; c < ab.numberOfChannels; c++) chs.push(ab.getChannelData(c));
          // Times are edited as heard (the − / + offset folded in) and saved that way with the offset back at 0.
          var off = l.synced ? (t.off || 0) : 0;
          var lines = l.lines.map(function (x) { return { t: x.t + off, s: x.s, w: x.w ? x.w.map(function (w) { return { t: w.t + off, at: w.at }; }) : null }; });
          if (!l.synced) { var st = Math.min(8, ab.duration * 0.05), span = Math.max(1, ab.duration - st - 4); lines.forEach(function (x, i) { x.t = st + span * i / lines.length; }); }
          var vp = window.portAutoSync && window.portAutoSync.cachedVocals(t.blob);
          ed = { on: true, t: t, lines: lines, dur: ab.duration, peaks: peaksOf(chs, ab.sampleRate), vpeaks: vp ? peaksOf([vp], 16000) : null,
            t0: 0, pps: 0, sel: -1, undo: [], drag: null, dirty: !l.synced, editing: -1 };
          $("rm-ed-title").textContent = "Edit: " + t.name; $("rm-ed-title").title = t.name;
          $("rm-ed-voc").disabled = !ed.vpeaks;
          $("rm-ed-voc").parentNode.title = ed.vpeaks ? "The singing from the last Auto sync of this song with Singer only (pink)" : "Run Auto sync on this song with Singer only to see the singing on its own";
          panel.classList.add("behind"); edBox.classList.add("open");
          edSize(); edLoad();
          if (lines[0]) { ed.t0 = Math.max(0, lines[0].t - 3); edClampView(); }
          setStatus(""); edBox.focus(); requestAnimationFrame(edDraw);
        }
        function closeEditor(saveIt) {
          if (!ed.on) return;
          if (!saveIt && ed.dirty && !window.confirm("Close the editor without saving your changes?")) return;
          var t = ed.t; edHideText();
          if (saveIt) { t.lyrics = toLrc(ed.lines); t.off = 0; put(t); }
          ed.on = false; edBox.classList.remove("open"); panel.classList.remove("behind");
          if (tracks[cur] === t) { lyr = t.lyrics ? parseLyrics(t.lyrics) : null; lyrIdx = -2; }
          setStatus(saveIt ? "Saved the lyrics timing for " + t.name + "." : ""); render(); panel.focus();
        }
        function toLrc(lines) { // enhanced LRC: [line start] text with <word start> before each timed word
          return lines.map(function (l) {
            var head = "[" + fmt(l.t) + "]";
            if (!l.s) return head;
            if (!l.w || !l.w.length) return head + l.s;
            var body = "", last = 0;
            l.w.forEach(function (w) { body += l.s.slice(last, w.at) + "<" + fmt(w.t) + ">"; last = w.at; });
            return head + body + l.s.slice(last);
          }).join("\n");
        }

        // ---- drawing ----
        function edGeom(i) {
          var L = ed.lines, ln = L[i], x0 = edX(ln.t), nx = i + 1 < L.length ? edX(L[i + 1].t) : edX(ed.dur);
          var x1 = ln.s ? Math.max(x0 + 18, nx - 2) : x0 + 18;
          return { x0: x0, x1: x1, y: ED_TOP + (i % 2) * ED_LANE, h: ED_LANE - 4 };
        }
        function edWave(c, peaks, color, top, h) {
          c.fillStyle = color;
          for (var px = 0; px < ed.W; px++) {
            var ta = edT(px), b0 = Math.max(0, Math.floor(ta * PEAKS)), b1 = Math.min(peaks.length, Math.max(b0 + 1, Math.floor(edT(px + 1) * PEAKS))), m = 0;
            for (var b = b0; b < b1; b++) if (peaks[b] > m) m = peaks[b];
            var bh = m * h;
            if (bh > 0.5) c.fillRect(px, top + h - bh, 1, bh);
          }
        }
        function edDraw() {
          if (!ed.on) return;
          var c = edCx, W = ed.W, H = ed.H, L = ed.lines, now = edMine() ? songTime() : 0;
          if (edMine() && !audio.paused && !ed.drag) { // follow the playhead
            var px = edX(now); if (px > W * 0.85 || px < 0) { ed.t0 = now - W * 0.15 / ed.pps; edClampView(); }
          }
          $("rm-ed-time").textContent = fmt(now); $("rm-ed-play").textContent = edMine() && !audio.paused ? "⏸" : "▶";
          $("rm-ed-undo").disabled = !ed.undo.length;
          c.setTransform(ed.d, 0, 0, ed.d, 0, 0); c.clearRect(0, 0, W, H);
          var wt = ED_WAVE, wh = H - ED_WAVE - ED_RULER;
          c.fillStyle = "rgba(255,255,255,.04)"; c.fillRect(0, wt, W, wh);
          edWave(c, ed.peaks, "rgba(150,170,255,.5)", wt, wh);
          if (ed.vpeaks && $("rm-ed-voc").checked) edWave(c, ed.vpeaks, "rgba(255,95,162,.85)", wt, wh);
          // ruler
          var steps = [0.5, 1, 2, 5, 10, 15, 30, 60], step = steps[steps.length - 1];
          for (var s = 0; s < steps.length; s++) if (steps[s] * ed.pps >= 64) { step = steps[s]; break; }
          c.fillStyle = "rgba(255,255,255,.55)"; c.font = "10px system-ui, sans-serif"; c.textBaseline = "middle";
          for (var tk = Math.ceil(ed.t0 / step) * step; edX(tk) < W; tk += step) {
            var rx = Math.round(edX(tk)) + 0.5; c.fillRect(rx, H - ED_RULER, 1, 5);
            var mm = Math.floor(tk / 60), ss = tk - mm * 60; c.fillText(mm + ":" + (ss < 10 ? "0" : "") + (step < 1 ? ss.toFixed(1) : Math.round(ss)), rx + 3, H - ED_RULER / 2 + 2);
          }
          // lines: a guide down through the waveform at each line start, the line's block in one of two rows
          for (var i = 0; i < L.length; i++) {
            var g = edGeom(i); if (g.x1 < 0 || g.x0 > W) continue;
            var sel = i === ed.sel;
            c.fillStyle = sel ? "rgba(255,95,162,.95)" : "rgba(255,95,162,.4)"; c.fillRect(Math.round(g.x0), g.y, sel ? 2 : 1, wt + wh - g.y);
            if (sel && L[i].w) { c.fillStyle = "rgba(255,211,110,.45)"; L[i].w.forEach(function (w) { c.fillRect(Math.round(edX(w.t)), wt, 1, wh); }); }
            c.fillStyle = sel ? "rgba(255,95,162,.4)" : (L[i].s ? "rgba(255,255,255,.13)" : "rgba(255,255,255,.06)");
            c.fillRect(g.x0, g.y, g.x1 - g.x0, g.h);
            if (sel) { c.strokeStyle = "#ff5fa2"; c.lineWidth = 1.5; c.strokeRect(g.x0 + 0.75, g.y + 0.75, g.x1 - g.x0 - 1.5, g.h - 1.5); }
            c.save(); c.beginPath(); c.rect(g.x0, g.y, g.x1 - g.x0, g.h); c.clip();
            c.fillStyle = "#fff"; c.font = "600 12px system-ui, sans-serif"; c.textBaseline = "middle";
            c.fillText(L[i].s || "♪", Math.max(g.x0, 0) + 5, g.y + g.h / 2 - 2);
            c.restore();
            if (L[i].w) { c.fillStyle = "#ffd36e"; L[i].w.forEach(function (w) { var wx = Math.round(edX(w.t)); if (wx >= g.x0 - 1 && wx <= g.x1 + 1) c.fillRect(wx - 1, g.y + g.h - 7, 2, 7); }); }
          }
          // playhead
          if (edMine()) { var hx = Math.round(edX(now)) + 0.5; c.fillStyle = "#fff"; c.fillRect(hx - 0.5, 0, 1.5, H - ED_RULER); }
          requestAnimationFrame(edDraw);
        }

        // ---- mouse / touch ----
        function edPos(e) { var r = edCv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
        function edHit(p) {
          var L = ed.lines, i, g, best = null, bd = 6;
          for (i = 0; i < L.length; i++) { // word marks first (they sit on the bottom edge of the line blocks); the nearest wins
            if (!L[i].w) continue; g = edGeom(i); if (p.y < g.y + g.h - 12 || p.y > g.y + g.h + 3 || g.x1 < 0 || g.x0 > ed.W) continue;
            for (var j = 0; j < L[i].w.length; j++) { var dd = Math.abs(p.x - edX(L[i].w[j].t)); if (dd < bd) { bd = dd; best = { kind: "word", i: i, j: j }; } }
          }
          if (best) return best;
          for (i = 0; i < L.length; i++) { g = edGeom(i); if (p.x >= g.x0 && p.x <= g.x1 && p.y >= g.y && p.y <= g.y + g.h) return { kind: "line", i: i }; }
          return { kind: "pan" };
        }
        edCv.addEventListener("pointerdown", function (e) {
          if (!ed.on || e.button > 0) return;
          e.preventDefault(); edCommitText(); try { edCv.setPointerCapture(e.pointerId); } catch (x) {}
          var p = edPos(e), h = edHit(p), L = ed.lines;
          ed.drag = { kind: h.kind, i: h.i, j: h.j, x: p.x, t0: ed.t0, moved: false, before: JSON.stringify(L), shift: e.shiftKey };
          if (h.kind === "line") {
            ed.sel = h.i; ed.drag.orig = L.map(function (l) { return l.t; });
            ed.drag.lo = edLo(h.i); ed.drag.hi = e.shiftKey ? ed.dur - (L[L.length - 1].t - L[h.i].t) : edHi(h.i);
          } else if (h.kind === "word") {
            ed.sel = h.i; var ws = L[h.i].w, j = h.j;
            ed.drag.orig = ws[j].t; ed.drag.linked = j === 0 && Math.abs(L[h.i].t - ws[0].t) < 0.011; // first word = line start
            ed.drag.lo = j > 0 ? ws[j - 1].t + 0.02 : edLo(h.i);
            ed.drag.hi = j + 1 < ws.length ? ws[j + 1].t - 0.02 : edHi(h.i);
          }
        });
        edCv.addEventListener("pointermove", function (e) {
          var dr = ed.drag; if (!ed.on) return;
          var p = edPos(e);
          if (!dr) { var hv = edHit(p); edCv.style.cursor = hv.kind === "word" ? "ew-resize" : hv.kind === "line" ? "grab" : "default"; return; }
          var dx = p.x - dr.x; if (Math.abs(dx) > 3) dr.moved = true; if (!dr.moved) return;
          var L = ed.lines, dt = dx / ed.pps;
          if (dr.kind === "pan") { ed.t0 = dr.t0 - dt; edClampView(); return; }
          if (dr.kind === "line") {
            var nt = Math.max(dr.lo, Math.min(dr.hi, dr.orig[dr.i] + dt)), d = nt - L[dr.i].t;
            for (var k = dr.i; k < (dr.shift ? L.length : dr.i + 1); k++) edShift(L[k], d);
          } else if (dr.kind === "word") {
            var w = L[dr.i].w[dr.j]; w.t = Math.max(dr.lo, Math.min(dr.hi, dr.orig + dt));
            if (dr.linked) L[dr.i].t = w.t;
          }
          edChanged();
        });
        function edUp(e) {
          var dr = ed.drag; if (!dr) return; ed.drag = null;
          if (dr.moved && dr.kind !== "pan") { ed.undo.push(dr.before); edChanged(); }
          else if (!dr.moved && dr.kind === "pan") { edLoad(); audio.currentTime = Math.max(0, Math.min(ed.dur, edT(edPos(e).x))); clk.ct = -1; lyrIdx = -2; ed.sel = -1; }
        }
        edCv.addEventListener("pointerup", edUp); edCv.addEventListener("pointercancel", edUp);
        edCv.addEventListener("wheel", function (e) {
          if (!ed.on) return; e.preventDefault();
          if (e.ctrlKey || e.metaKey) edZoom(Math.exp(-e.deltaY * 0.0025), edPos(e).x);
          else { ed.t0 += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / ed.pps; edClampView(); }
        }, { passive: false });
        function edZoom(f, atX) {
          var at = edT(atX); ed.pps = Math.max(ed.minPps, Math.min(400, ed.pps * f)); ed.t0 = at - atX / ed.pps; edClampView();
        }
        // double-click a line: change its words
        edCv.addEventListener("dblclick", function (e) {
          if (!ed.on) return; var h = edHit(edPos(e)); if (h.kind !== "line") return;
          var g = edGeom(h.i); ed.editing = h.i; ed.sel = h.i;
          edText.style.left = Math.max(0, Math.min(ed.W - 240, g.x0)) + "px"; edText.style.top = g.y + "px";
          edText.style.width = Math.max(240, Math.min(ed.W, g.x1 - g.x0)) + "px";
          edText.value = ed.lines[h.i].s; edText.style.display = "block"; edText.focus(); edText.select();
        });
        function edHideText() { ed.editing = -1; edText.style.display = "none"; }
        function edCommitText() {
          if (!ed.on || ed.editing < 0) return;
          var ln = ed.lines[ed.editing], s = edText.value.replace(/\s+/g, " ").trim(); edHideText();
          if (s === ln.s) return;
          edSnap();
          var toks = [], m, re = /\S+/g; while ((m = re.exec(s))) toks.push(m.index);
          if (!s) ln.w = null;
          else if (ln.w && ln.w.length) {
            if (toks.length === ln.w.length) ln.w.forEach(function (w, k) { w.at = toks[k]; }); // same words count: keep their times
            else { // spread the new words over the time the old ones took
              var a = ln.t, b = ln.w.length > 1 ? ln.w[ln.w.length - 1].t : a + 0.3 * (toks.length - 1);
              b = Math.min(Math.max(b, a + 0.25 * (toks.length - 1)), edHi(ed.lines.indexOf(ln)));
              ln.w = toks.map(function (at, k) { return { t: toks.length > 1 ? a + (b - a) * k / (toks.length - 1) : a, at: at }; });
            }
          }
          ln.s = s; edChanged();
        }
        edText.addEventListener("blur", edCommitText);

        // ---- buttons / keys ----
        function edToggle() { edLoad(); if (audio.paused) { audio.play().catch(function () {}); unity("SetGameMusicMuted", 1); } else audio.pause(); }
        function edHere() { // the selected line (or the next one to be sung) starts at the playhead
          if (!edMine()) return;
          var L = ed.lines, now = songTime(), i = ed.sel;
          if (i < 0) { i = 0; while (i < L.length && L[i].t <= now) i++; if (i >= L.length) return; }
          edSnap(); edShift(L[i], Math.max(edLo(i), Math.min(edHi(i), now)) - L[i].t);
          ed.sel = i + 1 < L.length ? i + 1 : -1; edChanged();
        }
        function edNudge(d) {
          var i = ed.sel; if (i < 0) return;
          edSnap(); edShift(ed.lines[i], Math.max(edLo(i), Math.min(edHi(i), ed.lines[i].t + d)) - ed.lines[i].t); edChanged();
        }
        function edKey(e) {
          if (e.target === edText) { if (e.code === "Enter") { e.preventDefault(); edCommitText(); edBox.focus(); } else if (e.code === "Escape") { e.preventDefault(); edHideText(); edBox.focus(); } return; }
          if (e.code === "Space") { e.preventDefault(); edToggle(); }
          else if (e.code === "Enter" || e.code === "NumpadEnter") { e.preventDefault(); edHere(); }
          else if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") { e.preventDefault(); edUndo(); }
          else if (e.code === "ArrowLeft" || e.code === "ArrowRight") { e.preventDefault(); edNudge((e.code === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 0.5 : 0.05)); }
          else if (e.code === "Escape") { e.preventDefault(); closeEditor(false); }
        }
        $("rm-ed-play").onclick = edToggle;
        $("rm-ed-here").onclick = edHere;
        $("rm-ed-undo").onclick = edUndo;
        $("rm-ed-zin").onclick = function () { edZoom(1.6, edMine() ? Math.max(0, Math.min(ed.W, edX(songTime()))) : ed.W / 2); };
        $("rm-ed-zout").onclick = function () { edZoom(1 / 1.6, edMine() ? Math.max(0, Math.min(ed.W, edX(songTime()))) : ed.W / 2); };
        $("rm-ed-save").onclick = function () { closeEditor(true); };
        $("rm-ed-cancel").onclick = function () { closeEditor(false); };

        // ---- song manager panel (opened from Settings) ----
        function isOpen() { return panel.classList.contains("open"); }
        function openSongs() {
          panel.classList.add("open"); unity("SetPanelOpen", 1);
          if (document.pointerLockElement) document.exitPointerLock();
          render(); panel.focus();
        }
        function closeSongs() {
          if (ed.on) { closeEditor(false); if (ed.on) return; }
          if (sync.on) cancelSync();
          panel.classList.remove("open"); unity("SetPanelOpen", 0); setStatus("");
          if (S.src !== "mine" && !audio.paused) stop(); // previews stop when the panel closes
        }
        $("rm-close").onclick = closeSongs;
        // While the panel is open, keyboard input belongs to it, not to the game.
        function onKey(e) {
          if (!isOpen()) return;
          e.stopImmediatePropagation();
          if (e.type !== "keydown") return;
          if (ed.on) return edKey(e);
          if (sync.on && (e.code === "Space" || e.code === "Enter")) { e.preventDefault(); tap(); }
          else if (sync.on && e.code === "Backspace") { e.preventDefault(); undo(); }
          else if (e.code === "Escape") { e.preventDefault(); if (sync.on) cancelSync(); else closeSongs(); }
        }
        window.addEventListener("keydown", onKey, true); window.addEventListener("keyup", onKey, true);

        $("rm-add").onclick = function () { $("rm-files").value = ""; $("rm-files").click(); };
        $("rm-files").onchange = async function () {
          var files = [].slice.call(this.files || []); if (!files.length) return;
          busy = true; render();
          var base = tracks.reduce(function (m, t) { return Math.max(m, (t.order || 0) + 1); }, 0);
          for (var k = 0; k < files.length; k++) {
            var f = files[k]; setStatus("Saving " + (k + 1) + " of " + files.length + ": " + f.name);
            var t = { id: Date.now() + "-" + k + "-" + Math.random().toString(36).slice(2, 7), name: f.name.replace(/\.[^.]+$/, ""), blob: f, lyrics: "", off: 0, order: base + k };
            await put(t); tracks.push(t); render(); await pause(30);
          }
          busy = false; setStatus("Added " + files.length + " song" + (files.length > 1 ? "s" : "") + "."); render();
        };
        $("rm-lyrfile").onchange = function () {
          var f = this.files && this.files[0], t = lyrFor; if (!f || !t) return;
          f.text().then(function (txt) {
            var l = parseLyrics(txt); if (!l) { setStatus("That file has no lyrics in it."); return; }
            t.lyrics = txt; t.off = 0; put(t);
            if (tracks[cur] === t) { lyr = l; lyrIdx = -2; }
            setStatus(l.synced ? "Synced lyrics loaded for " + t.name + "." : "Text lyrics loaded for " + t.name + '. Press "Sync" to time them exactly.');
            render();
          });
        };
        $("rm-play").onclick = function () { if (!tracks.length) return; if (audio.paused) { if (cur < 0) play(0, true); else { audio.play(); unity("SetGameMusicMuted", 1); } } else stop(); };
        $("rm-next").onclick = next; $("rm-prev").onclick = prev;
        $("rm-shuffle").onchange = function () { S.shuffle = this.checked; save(); };
        $("rm-vol").oninput = function () { S.vol = +this.value; audio.volume = S.vol; save(); };

        // ---- driven by the game's Settings ----
        var started = false;
        function setSource(src) {
          S.src = src;
          if (src === "mine") { if (started && tracks.length && audio.paused && !sync.on) play(cur < 0 ? 0 : cur); }
          else if (!isOpen()) stop();
        }
        function setKaraoke(on) { S.kara = !!on; lyrIdx = -2; }
        window.portRunMusic = { setSource: setSource, setKaraoke: setKaraoke, openSongs: openSongs };
        // Browsers allow sound only after a click/key press: "My music" starts on the first one after the game loads.
        function firstGesture() {
          if (!window.unityInstance) return;
          started = true;
          document.removeEventListener("pointerdown", firstGesture, true); document.removeEventListener("keydown", firstGesture, true);
          if (S.src === "mine" && tracks.length && audio.paused) play(cur < 0 ? 0 : cur);
        }
        document.addEventListener("pointerdown", firstGesture, true);
        document.addEventListener("keydown", firstGesture, true);
        window.portRunMusicReady = function () { if (!audio.paused) unity("SetGameMusicMuted", 1); };
        openDb().then(all).then(function (a) { tracks = (a || []).sort(function (x, y) { return (x.order || 0) - (y.order || 0); }); render(); });
      })();
    </script>
  </body>
</html>
