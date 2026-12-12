// Portal runtime adapter.
// Loaded only by portal builds (poki / crazygames). No-ops when no SDK is present.
//
// Event rules implemented here (per Poki/CrazyGames docs):
//  - gameplayStart() on the player's FIRST input, never on load.
//  - gameplayStop() on pause, menu, or run end.
//  - never two consecutive identical events.
//  - no events during ads (this build ships no ads).
(function () {
  const sdkName = window.PokiSDK ? 'poki' : window.CrazyGames ? 'crazygames' : null;
  if (!sdkName) return;

  const menu = document.getElementById('menu-screen');
  const hud = document.getElementById('game-hud');
  const pause = document.getElementById('pause-dialog');
  if (!menu) return;

  let started = false;
  let ready = false;

  function sdk() {
    if (sdkName === 'poki') {
      const p = window.PokiSDK;
      return { gameplayStart: () => p.gameplayStart(), gameplayStop: () => p.gameplayStop() };
    }
    const g = window.CrazyGames.SDK.game;
    return { gameplayStart: () => g.gameplayStart(), gameplayStop: () => g.gameplayStop() };
  }

  // "In gameplay" = the HUD is up and the pause dialog is not open.
  // The HUD only appears after the player starts a run, so this never fires on load.
  function isPlaying() {
    const hudVisible = hud && !hud.classList.contains('hidden');
    const paused = !!(pause && pause.open);
    return !!hudVisible && !paused;
  }

  function start() {
    if (started) return;
    started = true;
    try { sdk().gameplayStart(); } catch (e) { console.warn('gameplayStart failed', e); }
  }

  function stop() {
    if (!started) return;
    started = false;
    try { sdk().gameplayStop(); } catch (e) { console.warn('gameplayStop failed', e); }
  }

  function tick() {
    if (!ready) return;
    if (isPlaying()) start(); else stop();
  }

  async function init() {
    try {
      if (sdkName === 'poki') {
        await window.PokiSDK.init();
        window.PokiSDK.gameLoadingFinished();
      } else {
        await window.CrazyGames.SDK.init();
      }
    } catch (e) {
      // Portal SDK unavailable: keep the game playable, just skip telemetry.
      console.warn('Portal SDK init failed; continuing without telemetry.', e);
      return;
    }
    ready = true;
    tick();
  }

  // First input starts gameplay (never on load).
  const firstInput = () => { if (ready && isPlaying()) start(); };
  window.addEventListener('keydown', firstInput, { passive: true });
  window.addEventListener('pointerdown', firstInput, { passive: true });
  window.addEventListener('touchstart', firstInput, { passive: true });

  // Poll cheaply; the game has no viewport hooks to subscribe to.
  setInterval(tick, 250);
  window.addEventListener('load', () => { ready = true; tick(); });
  document.addEventListener('DOMContentLoaded', () => { if (ready) tick(); });

  init();
})();
