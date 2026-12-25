// Ordinary visits receive no data. A requested role may mount its form late.
chrome.runtime.sendMessage({ type: "ready" }).then(handoff => {
  if (!handoff || location.href !== handoff.url) return;
  const greenhouse = location.hostname === "job-boards.greenhouse.io";
  const notify = field => {
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const observer = new MutationObserver(fill);
  const stop = () => { observer.disconnect(); clearTimeout(timeout); };
  const timeout = setTimeout(stop, 10000);
  observer.observe(document.body, { childList: true, subtree: true });
  fill();

  function fill() {
    if (location.href !== handoff.url || Date.now() >= handoff.expires) return stop();
    const form = document.querySelector("form#application-form");
    if (!form?.querySelector(greenhouse ? "input#email" : 'input[name="email"]')) return;
    stop();
    function text(key, value) {
      const field = form.querySelector(greenhouse ? "input#" + key : 'input[name="' + key + '"]');
      if (!field || !value || field.value || field.disabled || field.readOnly ||
        !["text", "email", "tel"].includes(field.type) || location.href !== handoff.url) return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, value);
      notify(field);
    }
    const { name, email, phone } = handoff.contact;
    if (greenhouse) {
      const [first, ...rest] = name.split(/\s+/);
      text("first_name", first);
      text("last_name", rest.join(" "));
    } else text("name", name);
    text("email", email);
    text("phone", phone);
    const resume = form.querySelector(greenhouse ? 'input#resume[type="file"]' : 'input[name="resume"][type="file"]');
    if (!resume || resume.disabled || resume.files.length || location.href !== handoff.url) return;
    const file = handoff.file;
    const type = /\.pdf$/i.test(file.name) ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const bytes = Uint8Array.from(atob(file.data), c => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], file.name, { type }));
    resume.files = transfer.files;
    notify(resume);
  }
}).catch(() => {});
