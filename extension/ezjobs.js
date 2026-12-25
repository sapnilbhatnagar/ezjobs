// Isolated content script. The page only receives availability and status.
document.documentElement.dataset.ezjobsApply = "1";
let opening = false;
document.addEventListener("click", async event => {
  const button = event.target.closest("form#ezjobs-cv button#ezjobs-fill");
  if (!event.isTrusted || !button || button.disabled || opening || location.origin !== "https://www.ezjobs.company") return;
  opening = true;
  let status = "failed";
  try {
    const form = button.form;
    if (!form || form.id !== "ezjobs-cv" || !form.reportValidity()) return;
    const input = name => form.querySelector('input[name="' + name + '"]');
    const value = name => input(name)?.value.trim() ?? "";
    const file = input("cv")?.files?.[0];
    if (!file?.size || file.size > 5 * 1024 * 1024 || !/\.(pdf|docx)$/i.test(file.name)) return;
    const url = button.dataset.url;
    const contact = { name: value("name"), email: value("email"), phone: value("phone") };
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reader.onabort = reject;
      reader.readAsDataURL(file);
    });
    if (!button.isConnected || button.dataset.url !== url || input("cv")?.files?.[0] !== file) return;
    const opened = await chrome.runtime.sendMessage({ type: "open", url, contact, file: { name: file.name, data } });
    if (opened) status = "opened";
  } catch {
    // No logs containing application details.
  } finally {
    opening = false;
    button.dispatchEvent(new CustomEvent("ezjobs-fill-status", { detail: status }));
  }
}, true);
