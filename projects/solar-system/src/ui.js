// =========================================================
// Solar System — the panels.
//
// Everything that turns state into DOM: the body list, the
// details card, the sky-event feed and the retrograde plot.
// These functions take explicit arguments and touch nothing
// global, so they can be exercised against a stub DOM.
// =========================================================

import { heliocentric, jdToDate } from './astro.js';
import { apparentPath, geocentric, vecLength, eclipticCoords } from './sky.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "12 Mar 2027, 08:40 UT" */
export function formatDate(jd) {
  const d = jdToDate(jd);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ` +
    `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UT`;
}

/** A speed in days-per-second, rendered the way a human reads it. */
export function formatSpeed(daysPerSecond) {
  const abs = Math.abs(daysPerSecond);
  const sign = daysPerSecond < 0 ? '-' : '';
  if (abs <= 1 / 86400) return `${sign}real time`;
  if (abs < 1 / 24) return `${sign}${(abs * 86400).toFixed(0)} sec/sec`;
  if (abs < 1) return `${sign}${(abs * 24).toFixed(1)} hr/sec`;
  if (abs < 60) return `${sign}${abs.toFixed(1)} days/sec`;
  if (abs < 365.25) return `${sign}${(abs / 30.44).toFixed(1)} months/sec`;
  const yrs = abs / 365.25;
  return `${sign}${yrs.toFixed(yrs < 10 ? 1 : 0)} years/sec`;
}

/** Escape a string for safe insertion into innerHTML. */
export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

/** The clickable list of bodies down the left-hand side. */
export function renderBodyList(container, selectedId, bodies) {
  container.innerHTML = bodies.map((b) => `
    <button class="body-row" type="button" role="listitem"
            data-body="${esc(b.id)}" aria-pressed="${b.id === selectedId}">
      <span class="body-dot" style="background:${esc(b.color)};color:${esc(b.color)}"></span>
      <span>${esc(b.name)}</span>
      <span class="body-symbol">${esc(b.symbol || '')}</span>
    </button>`).join('');
}

/**
 * The fraction of a planet's disc that is lit, as seen from
 * Earth. 1 at opposition, 0 at superior conjunction.
 */
export function illuminationFraction(jd, el, earthEl) {
  const planet = heliocentric(jd, el);
  const earth = heliocentric(jd, earthEl);
  // From the planet: towards the Sun, and towards Earth.
  const toSun = { x: -planet.x, y: -planet.y, z: -planet.z };
  const toEarth = { x: earth.x - planet.x, y: earth.y - planet.y, z: earth.z - planet.z };
  const dot = (toSun.x * toEarth.x + toSun.y * toEarth.y + toSun.z * toEarth.z) /
    (vecLength(toSun) * vecLength(toEarth));
  return (1 + Math.max(-1, Math.min(1, dot))) / 2;
}

/** The details card for the selected body. */
export function renderInfo(container, body, jd, earthEl) {
  if (!body) {
    container.innerHTML = '<p class="info-blurb">Select a body.</p>';
    return;
  }

  const rows = [];
  const add = (label, value) => rows.push(`<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`);

  if (body.type === 'star') {
    add('Type', 'G2V main sequence');
    add('Radius', `${body.radiusKm.toLocaleString()} km`);
    add('Mass', `${(body.massKg / 1.989e30).toFixed(3)} solar masses`);
    add('Surface', '5,772 K');
    add('Age', '~4.6 billion years');
  } else {
    const helio = heliocentric(jd, body.el);
    const rSun = vecLength(helio);
    const geo = geocentric(jd, body.el, earthEl);
    const rEarth = vecLength(geo);
    const { lon, lat } = eclipticCoords(geo);

    add('Radius', `${body.radiusKm.toLocaleString()} km`);
    add('Mass', `${body.massKg.toExponential(2)} kg`);
    add('Day', `${Math.abs(body.dayHours).toFixed(1)} h${body.dayHours < 0 ? ' (retro)' : ''}`);
    add('Moons', String(body.moonCount));
    add('Mean temp', `${body.tempC} °C`);
    add('Axial tilt', `${body.tilt}°`);
    add('From Sun', `${rSun.toFixed(3)} AU`);
    add('From Earth', `${rEarth.toFixed(3)} AU`);
    add('Ecliptic lon', `${lon.toFixed(1)}°`);
    add('Ecliptic lat', `${lat.toFixed(1)}°`);
    add('Illuminated', `${(illuminationFraction(jd, body.el, earthEl) * 100).toFixed(0)}%`);
  }

  container.innerHTML = `
    <h3>${esc(body.symbol ? body.symbol + '  ' : '')}${esc(body.name)}</h3>
    <p class="info-blurb">${esc(body.blurb || '')}</p>
    <dl class="info-grid">${rows.join('')}</dl>`;
}

/** The upcoming sky events feed. */
export function renderEvents(container, events, currentJd) {
  if (!events.length) {
    container.innerHTML = '<p class="events-empty">Nothing within range.</p>';
    return;
  }

  container.innerHTML = events.map((ev) => {
    const past = ev.jd < currentJd;
    const meta = ev.sep !== undefined
      ? `${ev.sep.toFixed(2)}° apart`
      : `${ev.dist.toFixed(2)} AU from Earth`;
    return `
      <div class="event${past ? ' past' : ''}">
        <span class="event-name">${esc(ev.label)}</span>
        <span class="event-date">${esc(formatDate(ev.jd).split(',')[0])}</span>
        <span class="event-meta">${esc(meta)}</span>
      </div>`;
  }).join('');
}

/**
 * Plot a planet's apparent path against the stars.
 *
 * The horizontal axis is ecliptic longitude and the vertical is
 * latitude, both as seen from Earth, coloured from cool (past)
 * to warm (future). Because Earth overtakes the outer planets,
 * the track doubles back on itself — those little loops ARE
 * retrograde motion, drawn rather than described.
 *
 * @returns the number of retrograde loops found in the window.
 */
export function drawRetroPlot(canvas, planet, jd, earthEl, spanDays = 900) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0e1119';
  ctx.fillRect(0, 0, w, h);

  if (!planet || planet.type === 'star' || !planet.el) {
    ctx.fillStyle = '#5d6378';
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Select a planet', w / 2, h / 2);
    return 0;
  }

  const start = jd - spanDays / 2;
  const pts = apparentPath(start, planet.el, earthEl, spanDays, 700);

  // Unwrap the longitude so the track stays continuous across
  // the 0/360 seam instead of teleporting across the plot.
  const xs = [pts[0].lon];
  for (let i = 1; i < pts.length; i++) {
    let d = pts[i].lon - pts[i - 1].lon;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    xs.push(xs[i - 1] + d);
  }
  const ys = pts.map((p) => p.lat);

  const pad = 14;
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  // Keep the aspect sane: latitude spans far less than longitude.
  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(spanX * 0.12, Math.max(1e-6, maxY - minY));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const toScreen = (x, y) => ({
    x: pad + ((x - (cx - spanX / 2)) / spanX) * (w - pad * 2),
    y: h - pad - ((y - (cy - spanY / 2)) / spanY) * (h - pad * 2)
  });

  // Faint graticule.
  ctx.strokeStyle = 'rgba(148, 163, 204, 0.10)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const y = pad + ((h - pad * 2) * i) / 4;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke();
  }

  // The track, coloured by progress through the window.
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) {
    const a = toScreen(xs[i - 1], ys[i - 1]);
    const b = toScreen(xs[i], ys[i]);
    const t = pts[i].t;
    // Cool cyan in the past, warming to amber in the future.
    ctx.strokeStyle = t < 0.5
      ? `rgba(63, 224, 255, ${0.25 + t * 1.2})`
      : `rgba(255, 176, 46, ${0.25 + (1 - t) * 1.2})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Count the loops: each stretch of backwards longitude is one.
  let loops = 0;
  let inLoop = false;
  for (let i = 1; i < xs.length; i++) {
    const d = xs[i] - xs[i - 1];
    if (d < 0 && !inLoop) { loops++; inLoop = true; }
    else if (d >= 0) inLoop = false;
  }

  // Mark where "now" sits on the track.
  const nowIdx = Math.round(((jd - start) / spanDays) * (pts.length - 1));
  if (nowIdx >= 0 && nowIdx < pts.length) {
    const p = toScreen(xs[nowIdx], ys[nowIdx]);
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 176, 46, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#5d6378';
  ctx.font = '10px "Cascadia Code", Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${spanDays}-day window`, pad, h - 4);

  return loops;
}