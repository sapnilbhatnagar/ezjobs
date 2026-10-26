// Review-only handoff to the existing web app on port 4189. A hidden frame on that origin merges
// allowlisted sample roles into its own guest tracker. This proves the flow in one browser; it is
// not production sync, which must use the authenticated account backend.

export const WEB_ORIGIN = 'http://127.0.0.1:4189';
const status = { ready: false, unavailable: false, lastSaved: 0 };
let frame, queued = null, timer;
const listeners = new Set();

export function onBridge(fn) { listeners.add(fn); fn(status); }
const emit = () => listeners.forEach((fn) => fn(status));

export function connectBridge() {
  if (frame) return;
  frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = 'Local review handoff';
  frame.src = `${WEB_ORIGIN}/__review/handoff.html`;
  document.body.append(frame);
  timer = setTimeout(() => { if (!status.ready) { status.unavailable = true; emit(); } }, 5000);
  window.addEventListener('message', (e) => {
    if (e.origin !== WEB_ORIGIN || e.source !== frame.contentWindow) return;
    if (e.data?.type === 'ezjobs-review-ready') {
      clearTimeout(timer);
      Object.assign(status, { ready: true, unavailable: false });
      emit();
      if (queued) send(queued);
    }
    if (e.data?.type === 'ezjobs-review-saved') { status.lastSaved = Date.now(); emit(); }
  });
}

function send(items) {
  frame.contentWindow.postMessage({ type: 'ezjobs-review-handoff', items }, WEB_ORIGIN);
}

// items: [{ id, saved, priority: 'top' | 'interested' | 'later' }]
export function sendHandoff(items) {
  const payload = items.map((r) => ({ ...r, id: `greenhouse-ezreview-${r.id}` }));
  if (status.ready) send(payload); else queued = payload;
}
