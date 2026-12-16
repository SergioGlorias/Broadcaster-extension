// Lichess Broadcaster Tools — socket hook (MAIN world, document_start)
//
// Lichess keeps its study/broadcast WebSocket private inside its bundle, so we
// wrap the WebSocket constructor *before* Lichess loads to keep a reference to
// it. This lets the extension send the same socket messages the Lichess UI
// sends (e.g. "deleteChapter") with the user's own permissions.

(() => {
  'use strict';

  const lbt = (window.__lbt ??= {});
  if (lbt.socketHooked) return;
  lbt.socketHooked = true;

  const NativeWebSocket = window.WebSocket;
  const sockets = new Set();

  // Subclass so statics (WebSocket.OPEN, ...) and instanceof keep working.
  class TrackedWebSocket extends NativeWebSocket {
    constructor(...args) {
      super(...args);
      sockets.add(this);
      this.addEventListener('close', () => sockets.delete(this));
    }
  }
  window.WebSocket = TrackedWebSocket;

  const STUDY_SOCKET_RE = /\/study\/\w{8}\/socket\//;

  /** The open study socket of this page (broadcast rounds are studies). */
  function studySocket() {
    let found = null;
    for (const ws of sockets) {
      if (ws.readyState === NativeWebSocket.OPEN && STUDY_SOCKET_RE.test(ws.url)) found = ws;
    }
    return found;
  }

  /**
   * Sends a message on the study socket, in Lichess's format {t, d}.
   * Returns false if no open study socket is available.
   */
  lbt.sendToStudy = (t, d) => {
    const ws = studySocket();
    if (!ws) return false;
    ws.send(JSON.stringify(d === undefined ? { t } : { t, d }));
    return true;
  };

  /**
   * Sends a message and waits until the server confirms *our* change: after a
   * study change Lichess broadcasts {t: "reloadStudy", d: {w: {u, s}}}, where
   * `s` is the sri (socket id) of whoever made the change.
   * Resolves true when confirmed, false on timeout / no socket.
   */
  lbt.sendToStudyAndWait = (t, d, { waitFor = 'reloadStudy', timeout = 8000 } = {}) =>
    new Promise((resolve) => {
      const ws = studySocket();
      if (!ws) return resolve(false);
      const sri = new URL(ws.url).searchParams.get('sri');

      const done = (ok) => {
        clearTimeout(timer);
        ws.removeEventListener('message', onMessage);
        resolve(ok);
      };
      const onMessage = (e) => {
        if (typeof e.data !== 'string' || e.data[0] !== '{') return; // pings, etc.
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (msg.t !== waitFor) return;
        const who = msg.d?.w?.s;
        if (!sri || !who || who === sri) done(true);
      };
      const timer = setTimeout(() => done(false), timeout);
      ws.addEventListener('message', onMessage);
      ws.send(JSON.stringify(d === undefined ? { t } : { t, d }));
    });
})();
