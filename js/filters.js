export const PRICE_BANDS = {
  lo: [0, 3],
  mid: [3, 6],
  hi: [6, 999]
};

export const CORRIDORS = ['East', 'North', 'South', 'Central', 'West'];

export function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function bandOverlap(selectedBands, min, max) {
  return selectedBands.some((key) => {
    const range = PRICE_BANDS[key];
    return range && range[0] <= max && min <= range[1];
  });
}

export function projYear(prop) {
  const matches = (prop.poss || '').match(/20\d\d/g);
  if (matches) return Math.max(...matches.map(Number));
  return prop.status === 'ready' ? 2025 : 2030;
}

export function compBucket(prop) {
  const year = projYear(prop);
  if (prop.status === 'ready' || year <= 2026) return 'ready';
  if (year <= 2028) return 'y2728';
  if (year <= 2031) return 'y2931';
  return 'y32';
}

export function getDevelopers(props) {
  return Array.from(new Set(props.map((p) => p.dev))).sort();
}

export function filterProperties(props, criteria) {
  const {
    types = [],
    statuses = [],
    bands = [],
    completions = [],
    devs = [],
    corrs = [],
    query = ''
  } = criteria;
  const q = query.trim().toLowerCase();

  return props.filter((p) => {
    if (!types.includes(p.type)) return false;
    if (!statuses.includes(p.status)) return false;
    if (!bandOverlap(bands, p.min, p.max)) return false;
    if (!completions.includes(compBucket(p))) return false;
    if (devs.length > 0 && !devs.includes(p.dev)) return false;
    if (corrs.length > 0 && !corrs.includes(p.corr)) return false;
    if (q !== '') {
      const haystack = `${p.name} ${p.dev} ${p.area} ${p.corr}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function sortProperties(props, sortKey = 'def') {
  const list = [...props];
  if (sortKey === 'pmin') {
    list.sort((a, b) => a.min - b.min);
  } else if (sortKey === 'pmax') {
    list.sort((a, b) => b.max - a.max);
  } else if (sortKey === 'soon') {
    list.sort((a, b) => projYear(a) - projYear(b) || a.min - b.min);
  } else if (sortKey === 'late') {
    list.sort((a, b) => projYear(b) - projYear(a));
  } else if (sortKey === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  return list;
}

export function upcomingScheduleHtml(prop) {
  if (!prop.upcoming) return '';
  return '<div style="margin-top:5px;border-top:1px solid #333;padding-top:4px"><span class="rn">Upcoming project</span> — usually sold on a construction-linked payment plan (pay in slabs as it is built), so you can enter before completion while the metro / suburban-rail / ring-road network matures around it.</div>';
}

export function buildPopupHtml(prop, corrTransit) {
  const statusPill = prop.status === 'uc'
    ? '<span class="pill uc">Under construction</span>'
    : '<span class="pill op">Ready / resale</span>';
  const geoLabel = prop.geo === 'verified'
    ? '<span style="color:#2ec27e">GPS-verified (site visit)</span>'
    : prop.geo === 'geocoded'
      ? '<span style="color:#7fbfff">geocoded via Google Places (project-level)</span>'
      : '<span style="color:#e6b800">approx (locality-level)</span>';

  return (
    `<b>${prop.name}</b> ${prop.upcoming ? '<span class="rn">★</span>' : ''}` +
    `<br><small>${prop.dev} · ${prop.corr} · ${prop.area}</small>` +
    `<div style="margin-top:4px">${capitalize(prop.type)} · ${prop.config}</div>` +
    `<div>Price <b>₹${prop.min}–${prop.max} Cr</b> · ${statusPill}</div>` +
    `<div><b>Completion:</b> ${prop.poss}</div>` +
    `<div style="margin-top:5px;border-top:1px solid #333;padding-top:4px"><b>Transit (by ~2030)</b><br>${corrTransit[prop.corr] || ''}</div>` +
    `<div style="margin-top:4px"><small>Pin: ${geoLabel} — verify exact plot</small></div>` +
    upcomingScheduleHtml(prop)
  );
}

export function buildRowHtml(prop, index, typeColor) {
  const statusText = prop.status === 'uc' ? `UC ${prop.poss}` : 'Ready';
  return (
    `<div class="lrow" id="lrow-${index}" data-idx="${index}">` +
    `<span class="dot" style="background:${typeColor[prop.type]}"></span> ` +
    `${prop.upcoming ? '★ ' : ''}<b>${prop.name}</b><br>` +
    `<span class="lmeta">${prop.dev} · ${prop.area} · ₹${prop.min}–${prop.max} Cr · ${statusText}</span>` +
    `</div>`
  );
}
