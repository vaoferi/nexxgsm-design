// Automated contact + form contract and responsive geometry gate.
// Run via Playwright MCP: browser_run_code_unsafe({ filename: "nexxgsm-design/testing/contact-geometry.js" })
// against the live NAS staging URL (or production URL after release).
async (page) => {
  const failures = [];
  const url = page.url();
  const states = [
    [280, 480], [390, 844], [480, 280], [768, 1024], [1024, 768],
    [1440, 900], [900, 1440], [2560, 1080], [1080, 2560],
    [320, 640], [360, 740], [700, 900], [1100, 800], [1400, 900],
  ];

  if (!url.includes('nlmhelp.keenetic.link:18080') && !url.includes('biosunlocktool.com')) {
    return { pass: false, failures: ['unexpected target URL: ' + url] };
  }

  let contractChecked = false;
  for (const [w, h] of states) {
    await page.setViewportSize({ width: w, height: h });
    const result = await page.evaluate(() => {
      const errs = [];
      const vw = window.innerWidth;
      if (document.documentElement.scrollWidth > vw + 1) {
        errs.push(`horizontal overflow: scrollWidth=${document.documentElement.scrollWidth} vw=${vw}`);
      }

      const checkVisibleInViewport = (selector, label) => {
        const nodes = Array.from(document.querySelectorAll(selector));
        if (!nodes.length) errs.push(`missing: ${label}`);
        nodes.forEach((el, i) => {
          const r = el.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) errs.push(`invisible: ${label}[${i}]`);
          if (r.left < -1 || r.right > vw + 1) {
            errs.push(`out of viewport: ${label}[${i}] left=${Math.round(r.left)} right=${Math.round(r.right)} vw=${vw}`);
          }
        });
        return nodes;
      };

      const heroBtns = checkVisibleInViewport('.hero-cta-row > a', 'hero CTA');
      for (let i = 0; i < heroBtns.length; i++) {
        for (let j = i + 1; j < heroBtns.length; j++) {
          const a = heroBtns[i].getBoundingClientRect();
          const b = heroBtns[j].getBoundingClientRect();
          const overlap = a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          if (overlap) errs.push(`hero CTA overlap: ${i} and ${j}`);
        }
      }
      checkVisibleInViewport('.pay-row > *', 'buy row');
      checkVisibleInViewport('.contact-form', 'contact form');
      checkVisibleInViewport('.contact-privacy', 'contact privacy note');

      const tg = Array.from(document.querySelectorAll('a[href*="t.me"]')).map(a => a.getAttribute('href'));
      const wa = Array.from(document.querySelectorAll('a[href*="wa.me"]')).map(a => a.getAttribute('href'));
      const html = document.documentElement.outerHTML;
      // wa.me allowed shapes: bare number, or the same number with a prefilled
      // ?text= message (the "send a photo of your screen" pattern from the source).
      const waOk = h => h === 'https://wa.me/380976584210' || h.startsWith('https://wa.me/380976584210?');
      if (html.includes('BiosZone_bot')) errs.push('legacy BiosZone_bot still present');
      if (tg.length < 3 || tg.some(h => h !== 'https://t.me/vaoferi')) errs.push(`telegram links: ${JSON.stringify(tg)}`);
      if (wa.length < 3 || wa.some(h => !waOk(h))) errs.push(`whatsapp links: ${JSON.stringify(wa)}`);

      const form = document.querySelector('form.contact-form');
      if (!form) errs.push('contact form missing');
      else {
        if (form.getAttribute('action') !== 'https://formsubmit.co/vaoferi@gmail.com') errs.push('wrong form action');
        if ((form.getAttribute('method') || '').toLowerCase() !== 'post') errs.push('wrong form method');
        for (const n of ['name', 'email', 'message']) {
          const f = form.querySelector(`[name="${n}"]`);
          if (!f || !f.required) errs.push(`field ${n} missing or not required`);
        }
      }
      return errs;
    });
    for (const e of result) failures.push(`${w}x${h}: ${e}`);
    contractChecked = true;
  }
  return { pass: failures.length === 0 && contractChecked, states: states.length, failureCount: failures.length, failures: failures.slice(0, 40) };
}
