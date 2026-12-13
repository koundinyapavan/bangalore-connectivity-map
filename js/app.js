import { METRO, KRIDE, ROADS, PRR_IC } from '../data/transit.js';
import { BOTTLE, HUBS, SCHOOLS, HOSP } from '../data/context.js';
import { PROPS, TYPECOLOR, CORR_TRANSIT } from '../data/properties.js';
import {
  CORRIDORS,
  getDevelopers,
  filterProperties,
  sortProperties,
  buildPopupHtml,
  buildRowHtml
} from './filters.js';
import { createBasemaps, createAllLayers } from './layers.js';

const L = globalThis.L;
const MOBILE_BREAKPOINT = 768;
const ALL_DEVS = getDevelopers(PROPS);

const map = L.map('map', { zoomControl: true }).setView([12.99, 77.63], 11);
const basemaps = createBasemaps(L);
basemaps.light.addTo(map);

const BaseCtl = L.control({ position: 'bottomleft' });
BaseCtl.onAdd = function () {
  const container = L.DomUtil.create('div', 'basemap-ctl');
  container.innerHTML =
    '<button data-b="light" class="on">Map</button>' +
    '<button data-b="dark">Dark</button>' +
    '<button data-b="sat">Satellite</button>';
  L.DomEvent.disableClickPropagation(container);
  container.addEventListener('click', (e) => {
    const key = e.target.getAttribute && e.target.getAttribute('data-b');
    if (!key || !basemaps[key]) return;
    Object.keys(basemaps).forEach((k) => {
      if (map.hasLayer(basemaps[k])) map.removeLayer(basemaps[k]);
    });
    basemaps[key].addTo(map);
    basemaps[key].bringToBack();
    container.querySelectorAll('button').forEach((btn) => btn.classList.remove('on'));
    e.target.classList.add('on');
  });
  return container;
};
BaseCtl.addTo(map);

const {
  metroLayer,
  krideLayer,
  roadsLayer,
  bottLayer,
  ringsLayer,
  schoolLayer,
  hospLayer,
  propLayer
} = createAllLayers(L, {
  metro: METRO,
  kride: KRIDE,
  roads: ROADS,
  prrInterchanges: PRR_IC,
  bottlenecks: BOTTLE,
  hubs: HUBS,
  schools: SCHOOLS,
  hospitals: HOSP
});

let shownMarkers = [];
let activeTab = 'list';

const appEl = document.getElementById('app');
const sidebarEl = document.getElementById('controls');
const searchEl = document.getElementById('search');
const mobileSearchEl = document.getElementById('mobileSearch');
const sheetToggleLabel = document.getElementById('sheetToggleLabel');
const sheetExpandBtn = document.getElementById('sheetExpandBtn');

function isMobile() {
  return window.innerWidth < MOBILE_BREAKPOINT;
}

/* ---------------- TABS & SHEET STATE ---------------- */
const TAB_PANEL_IDS = {
  list: 'tab-list',
  filters: 'tab-filters',
  guide: 'verdict'
};

function activateTab(tabName) {
  if (!TAB_PANEL_IDS[tabName]) return;
  activeTab = tabName;
  document.querySelectorAll('.tab').forEach((btn) => {
    const isMatch = btn.getAttribute('data-tab') === tabName;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
  });
  Object.entries(TAB_PANEL_IDS).forEach(([key, panelId]) => {
    const panel = document.getElementById(panelId);
    if (panel) panel.classList.toggle('active', key === tabName);
  });
}

function getSheetState() {
  return (sidebarEl && sidebarEl.getAttribute('data-sheet')) || 'peek';
}

function setSheetState(state) {
  if (!sidebarEl) return;
  sidebarEl.setAttribute('data-sheet', state);
  if (sheetToggleLabel) {
    sheetToggleLabel.textContent = state === 'peek' ? 'Browse ▲' : 'Map ▼';
  }
  if (sheetExpandBtn) {
    sheetExpandBtn.textContent = state === 'full' ? 'Half ⤡' : 'Full ⤢';
  }
}

document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tabName = btn.getAttribute('data-tab');
    activateTab(tabName);
    if (isMobile() && getSheetState() === 'peek') {
      setSheetState('half');
    }
  });
});

/* Desktop/Tablet sidebar collapse */
function setSidebarCollapsed(collapsed) {
  if (!appEl) return;
  appEl.classList.toggle('sidebar-collapsed', collapsed);
  setTimeout(() => map.invalidateSize(), 240);
}

const collapseBtn = document.getElementById('sidebarCollapseBtn');
if (collapseBtn) collapseBtn.addEventListener('click', () => setSidebarCollapsed(true));
const expandBtn = document.getElementById('sidebarExpandBtn');
if (expandBtn) expandBtn.addEventListener('click', () => setSidebarCollapsed(false));

/* Mobile bottom sheet handle (tap + swipe) */
const sheetHandle = document.getElementById('sheetHandle');
if (sheetHandle) {
  let touchStartY = null;
  let swiped = false;

  sheetHandle.addEventListener('touchstart', (e) => {
    touchStartY = e.touches[0].clientY;
    swiped = false;
  }, { passive: true });

  sheetHandle.addEventListener('touchend', (e) => {
    if (touchStartY === null) return;
    const deltaY = e.changedTouches[0].clientY - touchStartY;
    touchStartY = null;
    if (Math.abs(deltaY) < 28) return;
    swiped = true;
    const cur = getSheetState();
    if (deltaY < 0) {
      setSheetState(cur === 'peek' ? 'half' : 'full');
    } else {
      setSheetState(cur === 'full' ? 'half' : 'peek');
    }
  }, { passive: true });

  sheetHandle.addEventListener('click', () => {
    if (swiped) {
      swiped = false;
      return;
    }
    setSheetState(getSheetState() === 'peek' ? 'half' : 'peek');
  });

  sheetHandle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setSheetState(getSheetState() === 'peek' ? 'half' : 'peek');
    }
  });
}

if (sheetExpandBtn) {
  sheetExpandBtn.addEventListener('click', () => {
    setSheetState(getSheetState() === 'full' ? 'half' : 'full');
  });
}

/* Mobile floating top-bar buttons (Filters / Guide) */
function toggleMobileTab(tabName) {
  if (getSheetState() !== 'peek' && activeTab === tabName) {
    setSheetState('peek');
  } else {
    activateTab(tabName);
    setSheetState('half');
  }
}

const mobileFilterBtn = document.getElementById('mobileFilterBtn');
if (mobileFilterBtn) mobileFilterBtn.addEventListener('click', () => toggleMobileTab('filters'));
const mobileGuideBtn = document.getElementById('mobileGuideBtn');
if (mobileGuideBtn) mobileGuideBtn.addEventListener('click', () => toggleMobileTab('guide'));

/* ---------------- FILTERING & RENDERING ---------------- */
function getChecked(cls) {
  return Array.from(document.querySelectorAll(`.${cls}:checked`)).map((el) => el.value);
}

function activeChips(id) {
  const container = document.getElementById(id);
  if (!container) return [];
  return Array.from(container.querySelectorAll('.chip.active')).map((el) => el.getAttribute('data-val'));
}

function updateFilterBadges({ types, statuses, bands, completions, devs, corrs }) {
  let activeCount = 0;
  if (types.length < 3) activeCount++;
  if (statuses.length < 2) activeCount++;
  if (bands.length < 3) activeCount++;
  if (completions.length < 4) activeCount++;
  if (devs.length > 0 && devs.length < ALL_DEVS.length) activeCount++;
  if (corrs.length > 0 && corrs.length < CORRIDORS.length) activeCount++;

  ['filterBadge', 'mobileFilterBadge'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = String(activeCount);
    el.classList.toggle('badge-hidden', activeCount === 0);
  });
}

function highlightRow(index) {
  document.querySelectorAll('.lrow.active').forEach((row) => row.classList.remove('active'));
  const row = document.getElementById(`lrow-${index}`);
  if (row) {
    row.classList.add('active');
    row.scrollIntoView({ block: 'nearest' });
  }
}

function focusProp(index) {
  const item = shownMarkers[index];
  if (!item) return;
  highlightRow(index);
  if (isMobile()) {
    setSheetState('peek');
  }
  if (propLayer.zoomToShowLayer && item.marker) {
    propLayer.zoomToShowLayer(item.marker, () => {
      if (item.marker.openPopup) item.marker.openPopup();
    });
  } else {
    map.setView([item.lat, item.lng], 15);
    if (item.marker && item.marker.openPopup) item.marker.openPopup();
  }
}

function renderProps() {
  propLayer.clearLayers();
  shownMarkers = [];

  const sortEl = document.getElementById('sort');
  const labelsEl = document.getElementById('lLabels');

  const query = searchEl && searchEl.value ? searchEl.value : '';
  const sortKey = sortEl ? sortEl.value : 'def';
  const showLabels = labelsEl ? labelsEl.checked : false;

  const criteria = {
    types: getChecked('fType'),
    statuses: getChecked('fStatus'),
    bands: getChecked('fBand'),
    completions: getChecked('fComplete'),
    devs: activeChips('devChips'),
    corrs: activeChips('corrChips'),
    query
  };

  updateFilterBadges(criteria);

  const filtered = filterProperties(PROPS, criteria);
  const sorted = sortProperties(filtered, sortKey);
  let rowsHtml = '';

  sorted.forEach((prop) => {
    const idx = shownMarkers.length;
    const marker = L.circleMarker([prop.lat, prop.lng], {
      radius: 8,
      weight: prop.upcoming ? 3 : 2,
      color: prop.upcoming ? '#e9c46a' : '#fff',
      fillColor: TYPECOLOR[prop.type],
      fillOpacity: 1
    })
      .bindPopup(buildPopupHtml(prop, CORR_TRANSIT), {
        autoPanPaddingTopLeft: L.point(16, 122),
        autoPanPaddingBottomRight: L.point(16, 78)
      })
      .bindTooltip(`${prop.upcoming ? '★ ' : ''}${prop.name}`, {
        permanent: showLabels,
        direction: 'right',
        className: 'plabel',
        offset: [8, 0]
      });

    marker.on('popupopen', () => highlightRow(idx));
    propLayer.addLayer(marker);
    shownMarkers.push({ lat: prop.lat, lng: prop.lng, marker });
    rowsHtml += buildRowHtml(prop, idx, TYPECOLOR);
  });

  const isFiltered = shownMarkers.length < PROPS.length || query.trim() !== '';
  const countEl = document.getElementById('count');
  if (countEl) {
    countEl.textContent = `${shownMarkers.length} of ${PROPS.length} shown${isFiltered ? ' · filtered' : ''}`;
  }
  const listBody = document.getElementById('listBody');
  if (listBody) listBody.innerHTML = rowsHtml;
  const listCount = document.getElementById('lcount');
  if (listCount) listCount.textContent = shownMarkers.length;
  const sheetCount = document.getElementById('sheetCount');
  if (sheetCount) sheetCount.textContent = shownMarkers.length;
}

function buildChips(id, values) {
  const container = document.getElementById(id);
  if (!container) return;
  container.innerHTML = values
    .map((val) => `<span class="chip active" data-val="${val}">${val}</span>`)
    .join('');
  container.addEventListener('click', (e) => {
    if (e.target && e.target.classList && e.target.classList.contains('chip')) {
      e.target.classList.toggle('active');
      renderProps();
    }
  });
}

buildChips('devChips', ALL_DEVS);
buildChips('corrChips', CORRIDORS);

/* Event delegation for property list rows */
const listBodyEl = document.getElementById('listBody');
if (listBodyEl) {
  listBodyEl.addEventListener('click', (e) => {
    const row = e.target.closest('.lrow');
    if (!row) return;
    const idx = Number(row.getAttribute('data-idx'));
    if (!Number.isNaN(idx)) focusProp(idx);
  });
}

/* Default layers on */
[metroLayer, krideLayer, propLayer].forEach((layer) => layer.addTo(map));
renderProps();

/* Sync desktop & mobile search inputs */
if (searchEl) {
  searchEl.addEventListener('input', () => {
    if (mobileSearchEl && mobileSearchEl.value !== searchEl.value) {
      mobileSearchEl.value = searchEl.value;
    }
    renderProps();
  });
}

if (mobileSearchEl) {
  mobileSearchEl.addEventListener('input', () => {
    if (searchEl && searchEl.value !== mobileSearchEl.value) {
      searchEl.value = mobileSearchEl.value;
    }
    renderProps();
    if (isMobile() && mobileSearchEl.value.trim() !== '') {
      activateTab('list');
      if (getSheetState() === 'peek') setSheetState('half');
    }
  });
}

/* Wire filters */
document.querySelectorAll('.fType,.fStatus,.fBand,.fComplete').forEach((el) => {
  el.addEventListener('change', renderProps);
});
document.getElementById('lLabels').addEventListener('change', renderProps);
document.getElementById('sort').addEventListener('change', renderProps);
document.getElementById('reset').addEventListener('click', () => {
  document.querySelectorAll('.fType,.fStatus,.fBand,.fComplete').forEach((el) => {
    el.checked = true;
  });
  document.querySelectorAll('.chip').forEach((chip) => chip.classList.add('active'));
  if (searchEl) searchEl.value = '';
  if (mobileSearchEl) mobileSearchEl.value = '';
  document.getElementById('sort').value = 'def';
  renderProps();
});

/* Layer toggles */
function bindLayerToggle(id, layer) {
  document.getElementById(id).addEventListener('change', (e) => {
    if (e.target.checked) {
      layer.addTo(map);
    } else {
      map.removeLayer(layer);
    }
  });
}

bindLayerToggle('lMetro', metroLayer);
bindLayerToggle('lKride', krideLayer);
bindLayerToggle('lRoads', roadsLayer);
bindLayerToggle('lBott', bottLayer);
bindLayerToggle('lRings', ringsLayer);
bindLayerToggle('lSchools', schoolLayer);
bindLayerToggle('lHosp', hospLayer);

window.addEventListener('resize', () => {
  map.invalidateSize();
});
