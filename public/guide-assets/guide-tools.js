// Optional reader tools. Article copy, images, links and FAQs are static HTML.
(() => {
  document.documentElement.classList.add('guide-tools-ready');
  const byId = id => document.getElementById(id);
  const status = document.createElement('p');
  status.className = 'guide-tool-status';
  status.setAttribute('role', 'status');
  document.body.append(status);
  let timer;
  const announce = message => {
    status.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ''; }, 3500);
  };
  document.querySelectorAll('[data-copy]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(byId(button.dataset.copy).textContent);
        announce((button.dataset.copyLabel || 'Template') + ' copied');
      } catch { announce('Copy unavailable. Select the text to copy it.'); }
    });
  });
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.filter === 'all'));
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      document.querySelectorAll('.hub[data-tags]').forEach(hub => { hub.hidden = filter !== 'all' && !hub.dataset.tags.split(' ').includes(filter); });
    });
  });
})();
