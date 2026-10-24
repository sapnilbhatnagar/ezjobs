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
  const clean = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9.-]/g, '');
  byId('guessBtn')?.addEventListener('click', () => {
    const first = clean(byId('fn').value);
    const last = clean(byId('ln').value);
    const domain = clean(byId('dom').value.trim().replace(/^https?:\/\//, '').split('/')[0]);
    const output = byId('guessOut');
    output.hidden = false;
    output.setAttribute('role', 'status');
    const list = byId('guessList');
    if (!first || !domain) {
      list.textContent = 'Add at least a first name and a company domain.';
      return;
    }
    const patterns = [first + '@' + domain];
    if (last) patterns.push(first + '.' + last + '@' + domain, first[0] + last + '@' + domain, first + last + '@' + domain, first[0] + '.' + last + '@' + domain);
    list.replaceChildren();
    patterns.forEach((pattern, index) => {
      const row = document.createElement('div');
      row.textContent = `${index + 1}. ${pattern}`;
      list.append(row);
    });
    const note = document.createElement('p');
    note.textContent = 'Verify each one before sending. Never send to all patterns at once.';
    list.append(note);
  });
  const scoreIds = ['sVerify', 'sFresh', 'sTarget', 'sPers', 'sCatch', 'sSource'];
  if (byId('scoreNum')) {
    const score = () => {
      const verified = Math.max(0, Math.min(100, Number(byId('sVerify').value) || 0));
      const total = Math.round(verified * .2) + scoreIds.slice(1).reduce((sum, id) => sum + Number(byId(id).value), 0);
      byId('scoreNum').textContent = total;
      byId('scoreLabel').textContent = total >= 75 ? 'Green: send it, in small batches' : total >= 45 ? 'Amber: fix first, then send' : 'Red: rebuild, do not send';
      byId('scoreTip').textContent = total >= 75 ? 'Keep daily volume low, watch bounces on day one, and triage replies the same day.' : total >= 45 ? 'Re-verify stale rows, shrink the batch, and add a real personal line before this goes anywhere near a sequence.' : 'This list will burn your domain. Rebuild it from live sources, one hub and one trigger at a time.';
    };
    scoreIds.forEach(id => byId(id).addEventListener('input', score));
    byId('scoreNum').parentElement.setAttribute('aria-live', 'polite');
    score();
  }
  document.querySelectorAll('[data-copy]').forEach(button => {
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(byId(button.dataset.copy).textContent);
        announce('Template copied');
      } catch { announce('Copy unavailable. Select the template text to copy it.'); }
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
