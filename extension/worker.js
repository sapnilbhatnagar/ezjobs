import { extensionTarget } from "./extensionTarget.js";

// Keep the handoff in memory only. One tab, one role, one use.
const pending = new Map();
chrome.tabs.onRemoved.addListener(id => pending.delete(id));
async function openRole(message) {
  const url = extensionTarget(message.url);
  if (!url || !message.file?.data || message.file.data.length > 6990508 ||
    !/\.(pdf|docx)$/i.test(message.file.name)) return false;
  const { id } = await chrome.tabs.create({ url: "about:blank" });
  pending.set(id, { url, contact: message.contact, file: message.file, expires: Date.now() + 20000 });
  setTimeout(() => pending.delete(id), 20000);
  try {
    await chrome.tabs.update(id, { url });
    return true;
  } catch {
    pending.delete(id);
    return false;
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.frameId !== 0 || sender.tab?.id == null) return;
  if (message.type === "open" && sender.origin === "https://www.ezjobs.company") {
    openRole(message).then(reply, () => reply(false));
    return true;
  }
  if (message.type === "ready") {
    const handoff = pending.get(sender.tab.id);
    pending.delete(sender.tab.id);
    reply(handoff && sender.url === handoff.url && Date.now() < handoff.expires ? handoff : null);
  }
});
