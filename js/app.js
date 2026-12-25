/* Canyons de Bavella · « Les canyons vus du ciel » · maquette Bonsite (pas un site officiel)
   Rendu 3D pré-calculé (Blender) : descente à travers les nuages, puis image 8K explorable. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const body = document.body;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const WIDE = matchMedia('(min-width: 900px), (orientation: landscape) and (max-height: 540px)');
  const dur = ms => (RM.matches ? 0 : ms);

  /* ---------- Espaces (lus dans le HTML, source unique des fiches) ---------- */
  const spaces = [...document.querySelectorAll('#canyons article')].map((el, i) => ({
    el, i, id: el.id,
    lngLat: [parseFloat(el.dataset.lng), parseFloat(el.dataset.lat)],
    short: el.dataset.short, side: el.dataset.side || 'right', cta: el.dataset.cta
  }));

  /* ---------- Services (petites icônes, toujours visibles) : OpenStreetMap et OpenCanyon ---------- */
  const SVC = { p: ['P', 'Parking'], col: ['col', 'Col'], vue: ['▲', 'Point de vue'], cas: ['≈', 'Cascades'] };
  const services = [
    ['s-col', 'col', 'Col de Bavella · 1 218 m'], ['s-p-bavella', 'p', 'Parking du col de Bavella'],
    ['s-aiguilles', 'vue', 'Aiguilles de Bavella'], ['s-larone', 'col', 'Bocca di Larone · 608 m'],
    ['s-p-larone', 'p', 'Parking de la Purcaraccia (payant)'], ['s-p-pulischellu', 'p', 'Pont de Polischellu'],
    ['s-p-arghjavara', 'p', "Aire d'accueil d'Arghjavara"], ['s-p-fiumicelli', 'p', 'Pont du Fiumicelli'],
    ['s-cascades', 'cas', 'Cascades de Purcaraccia']
  ].map(([id, t, name]) => ({ id, t, name: name || SVC[t][1] }));

  /* ---------- Vues pré-rendues ---------- */
  // téléphone : emprise des quatre tracés (u0, u1, v0, v1) et bande libre entre l'en-tête et les boutons du bas
  function routeBox() {
    const P = pinsUV && pinsUV.paths && pinsUV.paths[viewName];
    if (!P) return null;
    let u0 = 1, u1 = 0, v0 = 1, v1 = 0;
    for (const k in P) for (const kk of ['descent', 'approach', 'ret']) for (const q of P[k][kk] || []) {
      u0 = Math.min(u0, q[0]); u1 = Math.max(u1, q[0]); v0 = Math.min(v0, q[1]); v1 = Math.max(v1, q[1]);
    }
    return u1 > u0 ? [u0, u1, v0, v1] : null;
  }
  const metaOf = () => ({ w: 7680, h: 4320 });   // rendus 8K (oblique et plan)
  function phoneBand() {
    const vr = viewerEl.getBoundingClientRect(), lg = document.querySelector('.legend');
    const top = Math.max(vr.height * .15, lg ? lg.getBoundingClientRect().bottom - vr.top + 24 : 0);
    // bas de la bande : juste au-dessus de « Infos pratiques » (à défaut, la marge basse)
    const more = document.querySelector('#more'), mr = more && more.getBoundingClientRect();
    const bot = mr && mr.height ? mr.top - vr.top - 16 : vr.height - padBottom() + 30;
    return { top, bot, w: vr.width, h: vr.height };
  }
  // ordinateur : accueil 30 % plus serré que l'image entière, pour glisser librement dans tous les sens ;
  // téléphone : on recule pour que les quatre canyons et leurs tracés tiennent d'emblée à l'écran
  function homeZoom() {
    if (WIDE.matches) return innerWidth / innerHeight > 1 ? 1.32 : 1;
    const b = routeBox(), m = metaOf();
    if (!b || !m) return 1;
    const g = phoneBand(), cover = Math.max(g.w / m.w, g.h / m.h);
    const sc = Math.min((g.w - 56) / ((b[1] - b[0]) * m.w), (g.bot - g.top) / ((b[3] - b[2]) * m.h));
    return Math.min(1, sc / cover);
  }
  function padBottom() {
    const a = document.querySelector('.actions'), vr = viewerEl.getBoundingClientRect();
    const under = a ? Math.max(0, vr.bottom - a.getBoundingClientRect().top) : 0;
    return under + vr.height * (WIDE.matches ? .05 : .2);
  }
  // et décaler un peu les bords (Fiumicelli à l'est, sous les boutons de zoom)
  function padSide() { return WIDE.matches ? 90 : 60; }
  // la vue de départ se cadre sur les quatre canyons (milieu de leur emprise) ;
  // téléphone : le milieu des tracés tombe au milieu de la bande libre entre l'en-tête et les boutons
  function homeCenter() {
    if (!WIDE.matches) {
      const b = routeBox(), m = metaOf();
      if (b && m) {
        const g = phoneBand(), sc = Math.max(g.w / m.w, g.h / m.h) * homeZoom();
        const mid = (g.top + g.bot) / 2;
        // l'image entière tient dans la bande : on la centre entre la légende et « Infos pratiques » ; sinon on centre les tracés
        const v = m.h * sc <= g.bot - g.top ? .5 : (b[2] + b[3]) / 2;
        return [(b[0] + b[1]) / 2, v + (g.h / 2 - mid) / sc / m.h];
      }
    }
    const P = pinsUV && pinsUV[viewName];
    const pts = P ? spaces.map(s => P[s.id]).filter(Boolean) : [];
    if (!pts.length) return [0.5, 0.5];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  }
  const viewerEl = $('#viewer'), pinsEl = $('#pins');
  let pinsUV = null;
  const views = {
    oblique: RenderViewer.create($('#v-oblique'), { base: 'assets/rendu/oblique', onChange: v => v === views[viewName] && placePins(), reducedMotion: () => RM.matches, homeZoom, padBottom, padSide, homeCenter }),
    plan: RenderViewer.create($('#v-plan'), { base: 'assets/rendu/plan', onChange: v => v === views[viewName] && placePins(), reducedMotion: () => RM.matches, homeZoom, padBottom, padSide, homeCenter })
  };
  let viewName = 'oblique';
  window.__views = views;   // inspection (outils de développement)
  const view = () => views[viewName];
  views.plan.setActive(false);

  /* ---------- Chargement ---------- */
  const loader = $('#loader'), video = $('#intro');
  let progress = 0, ready = false;
  const setP = p => { progress = Math.max(progress, p); loader.style.setProperty('--p', progress); };
  setP(0.08);
  const t0 = performance.now();
  const videoReady = RM.matches ? Promise.resolve() : new Promise(res => {
    if (video.readyState >= 3) return res();
    video.addEventListener('canplaythrough', res, { once: true });
    video.addEventListener('error', res, { once: true });
    setTimeout(res, 6000);                       // réseau lent : on ne bloque pas l'accueil
  });
  document.fonts.ready.then(() => setP(0.3));
  const pinsReady = fetch('assets/rendu/pins.json').then(r => r.json()).then(p => (pinsUV = p)).catch(() => null);
  views.oblique.ready.then(() => setP(0.45));
  Promise.all([views.oblique.preload().then(() => setP(0.75)), videoReady.then(() => setP(0.9)), pinsReady])
    .then(() => setTimeout(reveal, Math.max(300, 900 - (performance.now() - t0))));
  setTimeout(reveal, 9000);

  function reveal() {
    if (ready) return;
    ready = true;
    setP(1);
    $('#sheet').hidden = false;
    $('#sheet').inert = true;
    body.classList.add('is-ready');
    views.plan.preload();                        // la vue de dessus se charge pendant l'accueil
  }

  /* ---------- Arrivée : la descente à travers les nuages ---------- */
  let state = 'hero';
  const skipBtn = $('#skip');

  function explore() {
    if (state !== 'hero' || !ready) return;
    state = 'flying';
    body.classList.add('is-flying');
    if (RM.matches) return land();
    skipBtn.hidden = false;
    skipBtn.focus({ preventScroll: true });
    video.currentTime = 0;
    const p = video.play();
    if (p && p.catch) p.catch(() => land());
  }
  video.addEventListener('ended', () => land());
  function skip() {
    if (state !== 'flying') return;
    video.pause();
    land();
  }
  function land() {
    if (state === 'map') return;
    state = 'map';
    skipBtn.hidden = true;
    // même cadrage que la dernière image de la vidéo, puis léger rapprochement pendant que les nuages se dissipent
    views.oblique.full(0);
    views.oblique.home(dur(2200));
    body.classList.remove('is-flying');
    body.classList.add('is-map');
    addPins();
    showHint();
    setTimeout(() => { video.pause(); video.hidden = true; }, dur(1400));
  }
  // Revoir l'arrivée depuis la vue 3D
  function replay() {
    if (state !== 'map' || RM.matches) return;
    closeSheet();
    if (viewName !== 'oblique') setView(false);
    body.classList.add('is-replay');
    video.hidden = false;
    body.classList.remove('is-map');
    body.classList.add('is-flying');
    state = 'flying';
    skipBtn.hidden = false;
    video.currentTime = 0;
    requestAnimationFrame(() => body.classList.remove('is-replay'));
    const p = video.play();
    if (p && p.catch) p.catch(() => land());
  }
  $('#explore').addEventListener('click', explore);
  skipBtn.addEventListener('click', skip);

  /* ---------- Repères ---------- */
  function addPins() {
    if (pinsEl.childElementCount) return;
    spaces.forEach((s, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pin pin--${s.side}`;
      b.style.setProperty('--d', `${k * 90}ms`);
      b.setAttribute('aria-label', s.el.querySelector('h2').textContent);
      b.innerHTML = `<span class="pin-dot" aria-hidden="true">${k + 1}</span><span class="pin-label" aria-hidden="true">${s.short}</span>`;
      b.addEventListener('click', e => { e.stopPropagation(); openSpace(k); });
      s.pin = b;
      pinsEl.append(b);
    });
    services.forEach(sv => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `svc svc--${sv.t}`;
      b.setAttribute('aria-label', sv.name);
      b.innerHTML = `<span class="svc-ico" aria-hidden="true">${SVC[sv.t][0]}</span><span class="svc-label" aria-hidden="true">${sv.name}</span>`;
      b.addEventListener('click', e => { e.stopPropagation(); const on = !b.classList.contains('is-open'); pinsEl.querySelectorAll('.svc.is-open').forEach(x => x.classList.remove('is-open')); b.classList.toggle('is-open', on); });
      sv.pin = b;
      pinsEl.append(b);
    });
    placePins();
  }
  let labelsOn = null;
  function placePins() {
    const v = view();
    // sur téléphone, la vue de départ est déjà serrée : les étiquettes s'affichent dès qu'on zoome un peu
    const on = v.scale >= v.minScale * (WIDE.matches ? 1 : 1.25);
    if (on !== labelsOn) { labelsOn = on; body.classList.toggle('show-labels', on); }
    // poignée tactile : quand l'image tient en hauteur, un glissement vertical fait défiler la page
    const fitsH = v.scale * 4320 <= v.size.h + 1;
    // téléphone : la carte se parcourt librement dans tous les sens (on rejoint la page par « Infos pratiques » ou le menu)
    v.canvas.style.touchAction = WIDE.matches && fitsH && v.atMin() ? 'pan-y' : 'none';
    if (!pinsUV) return;
    const { w, h } = v.size;
    drawRoutes(v, w, h);
    spaces.forEach(s => {
      if (!s.pin) return;
      const uv = pinsUV[viewName][s.id];
      if (!uv) { s.pin.hidden = true; return; }
      const p = v.project(uv[0], uv[1]);
      const out = p.x < -40 || p.y < -40 || p.x > w + 40 || p.y > h + 40;
      s.pin.hidden = out;
      s.pin.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      s.px = p;
    });
    declutter();
    // services : toujours affichés ; quand ils se serrent (vue d'ensemble), on les écarte un peu les uns des autres,
    // des points des lieux et des étiquettes, sans jamais en masquer un
    const pts = [];
    services.forEach(s => {
      if (!s.pin) return;
      const uv = pinsUV[viewName][s.id];
      if (!uv) { s.pin.hidden = true; return; }
      const p = v.project(uv[0], uv[1]);
      pts.push({ s, x: p.x, y: p.y, x0: p.x, y0: p.y });
    });
    spreadServices(pts);
    pts.forEach(({ s, x, y }) => {
      s.pin.hidden = x < -20 || y < -20 || x > w + 20 || y > h + 20;
      s.pin.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    });
  }

  /* ---------- Tracés : approche, descente (et son emprise), retour ---------- */
  const routesEl = $('#routes');
  const NS = 'http://www.w3.org/2000/svg';
  const routeEls = {};
  function drawRoutes(v, w, h) {
    const P = pinsUV.paths && pinsUV.paths[viewName];
    if (!P) return;
    routesEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const k = Math.max(.6, Math.min(2.2, v.scale / v.minScale));     // épaisseur qui suit un peu le zoom
    routesEl.style.setProperty('--k', k.toFixed(2));
    const line = pts => pts.map((p, i) => { const q = v.project(p[0], p[1]); return (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }).join('');
    spaces.forEach(s => {
      const c = P[s.id];
      if (!c) return;
      let g = routeEls[s.id];
      if (!g || g.view !== viewName) {
        if (g) g.el.remove();
        const el = document.createElementNS(NS, 'g');
        el.setAttribute('class', 'route' + (s.id === 'vacca' ? ' route--confirm' : ''));
        el.dataset.id = s.id;
        el.innerHTML = '<path class="r-zone"/><path class="r-appr"/><path class="r-ret"/><path class="r-desc"/><circle class="r-start" r="5"/><circle class="r-end" r="5"/>';
        routesEl.append(el);
        g = routeEls[s.id] = { el, view: viewName };
      }
      const q = g.el.children;
      const d = c.descent ? line(c.descent) : '';
      q[0].setAttribute('d', d); q[3].setAttribute('d', d);
      q[1].setAttribute('d', c.approach ? line(c.approach) : '');
      q[2].setAttribute('d', c.ret ? line(c.ret) : '');
      const dot = (el, p) => { if (!p) { el.style.display = 'none'; return; } const o = v.project(p[0], p[1]); el.setAttribute('cx', o.x.toFixed(1)); el.setAttribute('cy', o.y.toFixed(1)); el.style.display = ''; };
      const ends = c.descent ? [c.descent[0], c.descent[c.descent.length - 1]] : [];
      dot(q[4], c.start || ends[0]); dot(q[5], c.end || ends[1]);
    });
  }
  function markRoute(id) {
    Object.values(routeEls).forEach(g => g.el.classList.toggle('is-active', g.el.dataset.id === id));
    routesEl.classList.toggle('has-active', !!id);
  }

  function spreadServices(pts) {
    const GAP = 23;                                         // écart mini entre deux icônes (px)
    const dots = spaces.filter(s => s.pin && !s.pin.hidden && s.px).map(s => s.px);
    const labs = labelRects;
    for (let it = 0; it < 40; it++) {
      let moved = false;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d >= GAP) continue;
          if (d < .01) { dx = Math.cos(i + j); dy = Math.sin(i + j); d = 1; }
          const push = (GAP - d) / 2 / d;
          a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push; moved = true;
        }
        dots.forEach(p => {
          let dx = a.x - p.x, dy = a.y - p.y, d = Math.hypot(dx, dy);
          if (d >= 21) return;
          if (d < .01) { dx = 0; dy = 1; d = 1; }
          const k = (21 - d) / d; a.x += dx * k; a.y += dy * k; moved = true;
        });
        labs.forEach(r => {
          if (a.x < r.x0 - 11 || a.x > r.x1 + 11 || a.y < r.y0 - 11 || a.y > r.y1 + 11) return;
          const up = a.y - (r.y0 - 11), down = (r.y1 + 11) - a.y;   // sortir par le bord haut ou bas le plus proche
          a.y += up < down ? -up : down; moved = true;
        });
        // rappel doux vers la vraie position
        a.x += (a.x0 - a.x) * .04; a.y += (a.y0 - a.y) * .04;
      }
      if (!moved) break;
    }
  }

  // étiquettes qui se chevauchent : on essaie l'autre côté, sinon l'étiquette ne s'affiche qu'au survol
  const PRIO = ['purcaraccia', 'pulischellu', 'fiumicelli', 'vacca'];
  let labelRects = [];
  function declutter() {
    const vis = spaces.filter(s => s.pin && !s.pin.hidden && s.px);
    const dots = vis.map(s => ({ x0: s.px.x - 10, x1: s.px.x + 10, y0: s.px.y - 10, y1: s.px.y + 10, s }));
    const hit = (r, list) => list.some(q => q.s !== r.s && r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0);
    const placed = [];
    const order = vis.slice().sort((a, b) => ((PRIO.indexOf(a.id) + 99) % 99) - ((PRIO.indexOf(b.id) + 99) % 99));
    order.forEach(s => {
      const lab = s.pin.querySelector('.pin-label');
      const lw = s.lw || (s.lw = lab.offsetWidth || 120);
      const rect = side => side === 'left'
        ? { x0: s.px.x - 18 - lw, x1: s.px.x - 14, y0: s.px.y - 15, y1: s.px.y + 15, s }
        : { x0: s.px.x + 14, x1: s.px.x + 18 + lw, y0: s.px.y - 15, y1: s.px.y + 15, s };
      const sides = [s.side, s.side === 'left' ? 'right' : 'left'];
      const ok = sides.find(sd => { const r = rect(sd); return !hit(r, placed) && !hit(r, dots); });
      const sd = ok || s.side;
      s.pin.classList.toggle('pin--left', sd === 'left');
      s.pin.classList.toggle('pin--right', sd !== 'left');
      s.pin.classList.toggle('is-quiet', !ok);
      if (ok) placed.push(rect(ok));
    });
    labelRects = body.classList.contains('show-labels') ? placed : [];
  }

  /* ---------- Fiche ---------- */
  const sheet = $('#sheet'), sheetBody = $('#sheet-body'), sheetIdx = $('#sheet-idx');
  let current = -1, returnFocus = null;
  const pad2 = n => String(n).padStart(2, '0');

  function ctaFor(s) {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-cta';
    const a = document.createElement('a');
    a.className = 'btn-book';
    a.href = '#reserver';
    a.textContent = 'Réserver ';
    a.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>');
    a.addEventListener('click', e => { e.preventDefault(); book(s.id); });
    wrap.append(a);
    if (s.cta === 'route') {
      const r = document.createElement('a');
      r.className = 'btn-line'; r.target = '_blank'; r.rel = 'noopener';
      r.href = `https://www.google.com/maps/dir/?api=1&destination=${s.lngLat[1]},${s.lngLat[0]}`;
      r.textContent = 'Itinéraire au parking';
      wrap.append(r);
    }
    const near = document.createElement('button');
    near.type = 'button'; near.className = 'btn-line'; near.textContent = 'Voir de près';
    near.addEventListener('click', () => focusSpace(s, 3.2));
    wrap.append(near);
    return wrap;
  }
  // décalage pour que le repère ne soit pas caché par la fiche
  function sheetOffset() {
    if (WIDE.matches) return [Math.round((sheet.offsetWidth + 20) / 2), 0];
    return [0, -Math.round(sheet.offsetHeight / 2 + 10)];
  }
  function focusSpace(s, zoom) {
    const uv = pinsUV && pinsUV[viewName][s.id];
    if (uv) view().focus(uv[0], uv[1], { zoom, offset: sheetOffset(), ms: dur(1000) });
  }
  function openSheet() {
    if (!sheet.classList.contains('is-open')) returnFocus = document.activeElement;
    sheet.inert = false;
    sheet.style.removeProperty('--drag');
    sheet.classList.add('is-open');
    body.classList.add('sheet-open');
    hideHint();
    requestAnimationFrame(() => sheet.focus({ preventScroll: true }));
  }
  function openSpace(k) {
    k = (k + spaces.length) % spaces.length;
    const s = spaces[k];
    spaces.forEach(x => x.pin && x.pin.classList.toggle('is-active', x === s));
    markRoute(s.id);
    current = k;
    sheetIdx.textContent = `${pad2(k + 1)} / ${pad2(spaces.length)}`;
    sheet.querySelector('.sheet-nav').hidden = false;
    sheetBody.replaceChildren(...[...s.el.children].filter(c => !c.classList.contains('on-map')).map(c => c.cloneNode(true)));
    sheetBody.querySelector('h2').id = 'sheet-title';
    sheetBody.append(ctaFor(s));
    sheetBody.scrollTop = 0;
    openSheet();
    requestAnimationFrame(() => focusSpace(s, WIDE.matches ? 2 : 1.7));
  }
  function openHours() {
    spaces.forEach(x => x.pin && x.pin.classList.remove('is-active'));
    markRoute(null);
    current = -1;
    sheetIdx.textContent = 'SÉCURITÉ';
    sheet.querySelector('.sheet-nav').hidden = false;
    sheet.querySelectorAll('[data-nav]').forEach(b => (b.hidden = true));
    sheetBody.replaceChildren($('#tpl-hours').content.cloneNode(true));
    openSheet();
  }
  function closeSheet() {
    if (!sheet.classList.contains('is-open')) return;
    sheet.classList.remove('is-open');
    sheet.inert = true;
    body.classList.remove('sheet-open');
    sheet.querySelectorAll('[data-nav]').forEach(b => (b.hidden = false));
    spaces.forEach(x => x.pin && x.pin.classList.remove('is-active'));
    markRoute(null);
    current = -1;
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
  }
  sheet.addEventListener('click', e => {
    const nav = e.target.closest('[data-nav]');
    if (nav && current >= 0) openSpace(current + Number(nav.dataset.nav));
    if (e.target.closest('[data-close]')) closeSheet();
    const go = e.target.closest('[data-goto]');
    if (go) { const k = spaces.findIndex(x => x.id === go.dataset.goto); if (k >= 0) openSpace(k); }
    const sc = e.target.closest('a[href^="#"]');
    if (sc && !sc.closest('.sheet-cta')) { e.preventDefault(); closeSheet(); scrollToEl($(sc.getAttribute('href'))); }
  });
  $('#hours').addEventListener('click', openHours);
  viewerEl.addEventListener('v-tap', closeSheet);

  // glisser la poignée vers le bas pour fermer (mobile)
  (() => {
    const grab = $('.sheet-grab');
    let y0 = null, dy = 0;
    grab.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; grab.setPointerCapture(e.pointerId); sheet.classList.add('is-dragging'); });
    grab.addEventListener('pointermove', e => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      sheet.style.setProperty('--drag', `${dy}px`);
    });
    const end = () => {
      if (y0 === null) return;
      y0 = null;
      sheet.classList.remove('is-dragging');
      if (dy > 70) closeSheet(); else sheet.style.removeProperty('--drag');
    };
    grab.addEventListener('pointerup', end);
    grab.addEventListener('pointercancel', end);
  })();

  /* ---------- Contrôles ---------- */
  // Vue 3D par défaut ; le bouton en haut à gauche bascule vers le plan vu de dessus (même rendu, caméra verticale)
  const viewBtn = $('#view'), viewTxt = $('#view-txt');
  function setView(plan) {
    const next = plan ? 'plan' : 'oblique';
    if (next === viewName) return;
    viewName = next;
    viewBtn.setAttribute('aria-pressed', plan);
    viewTxt.textContent = plan ? 'Vue 3D' : 'Plan';
    viewBtn.setAttribute('aria-label', plan ? 'Revenir à la vue 3D' : 'Afficher le plan vu de dessus');
    views.oblique.setActive(!plan); views.plan.setActive(plan);
    $('#v-oblique').classList.toggle('is-on', !plan);
    $('#v-plan').classList.toggle('is-on', plan);
    view().home(0);
    if (current >= 0) focusSpace(spaces[current], WIDE.matches ? 2 : 1.7);
    Object.values(routeEls).forEach(g => g.el.remove());
    for (const k in routeEls) delete routeEls[k];
    placePins();
    if (current >= 0) markRoute(spaces[current].id);
  }
  viewBtn.addEventListener('click', () => setView(viewName === 'oblique'));
  $('#controls').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'in') view().zoomBy(1.7, dur(450));
    if (act === 'out') view().zoomBy(1 / 1.7, dur(450));
    if (act === 'home') { closeSheet(); view().home(dur(900)); }
    if (act === 'replay') replay();
  });

  /* ---------- Indication de geste ---------- */
  const hint = $('#hint');
  let hintTimer;
  function showHint() {
    hint.classList.add('is-on');
    hintTimer = setTimeout(hideHint, 6500);
  }
  function hideHint() {
    clearTimeout(hintTimer);
    hint.classList.remove('is-on');
  }
  viewerEl.addEventListener('v-interact', hideHint);


  /* ---------- Clavier ---------- */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (state === 'flying') skip(); else closeSheet(); }
    if (current >= 0 && sheet.contains(document.activeElement) && !e.target.closest('a,button')) {
      if (e.key === 'ArrowRight') openSpace(current + 1);
      if (e.key === 'ArrowLeft') openSpace(current - 1);
    }
  });
  WIDE.addEventListener('change', () => { placePins(); if (current >= 0) openSpace(current); });

  /* ---------- Partie classique sous la vue ---------- */
  const stage = $('#carte');
  const scrollToEl = el => el.scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth', block: 'start' });

  // Revenir à la vue et ouvrir la fiche d'un espace (l'arrivée est jouée d'abord si besoin)
  function showOnMap(id) {
    const k = spaces.findIndex(s => s.id === id);
    if (k < 0) return;
    scrollToEl(stage);
    const go = () => {
      if (state === 'hero') { state = 'flying'; body.classList.add('is-flying'); land(); }
      if (state === 'map') openSpace(k);
    };
    if (window.scrollY < 4) go(); else setTimeout(go, RM.matches ? 0 : 650);
  }
  spaces.forEach(s => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'on-map';
    b.innerHTML = 'Voir sur la vue <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>';
    b.addEventListener('click', () => showOnMap(s.id));
    s.el.append(b);
  });
  document.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => showOnMap(b.dataset.goto)));
  document.querySelectorAll('[data-scroll]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closeSheet(); scrollToEl($(a.getAttribute('href'))); }));

  // Réservation : démonstration, rien n'est enregistré ni envoyé
  const resa = $('#resa');
  function book(id) {
    closeSheet();
    if (id) resa.canyon.value = id;
    scrollToEl($('#reserver'));
  }
  resa.addEventListener('submit', e => {
    e.preventDefault();
    const m = $('#resa-msg');
    const name = resa.canyon.selectedOptions[0].textContent.split(' · ')[0];
    m.textContent = `Démonstration : votre demande pour ${name} n'a été ni enregistrée ni envoyée. Sur le vrai site, elle partirait chez le guide.`;
    m.hidden = false;
  });

  // Étiquettes du plan d'accès : placées d'après les repères (vue de dessus recadrée, voir build-web-assets.mjs)
  pinsReady.then(p => {
    if (!p || !p.plan || !p.crop) return;
    document.querySelectorAll('.tag-on-map[data-pin]').forEach(t => {
      const uv = p.plan[t.dataset.pin]; if (!uv) return;
      t.style.setProperty('--u', ((uv[0] * 7680 - p.crop.left) / p.crop.width * 100).toFixed(2) + '%');
      t.style.setProperty('--v', ((uv[1] * 4320 - p.crop.top) / p.crop.height * 100).toFixed(2) + '%');
    });
  });

  // Apparition des blocs au défilement (une seule fois, sans boucle)
  if ('IntersectionObserver' in window && !RM.matches) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.rv, .cards article').forEach(el => { el.classList.add('rv'); io.observe(el); });
  } else {
    document.querySelectorAll('.rv').forEach(el => el.classList.add('in'));
  }
})();

// Sur la partie site, la barre Réserver/Appeler flottante laisse la place à la navigation
(() => {
  const stage = document.getElementById('carte');
  if (!stage || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => document.body.classList.toggle('on-page', e.intersectionRatio < 0.15),
    { threshold: [0, 0.15, 0.5] }).observe(stage);
})();
