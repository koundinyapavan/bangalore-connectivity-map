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

function getChecked(cls) {
  return Array.from(document.querySelectorAll(`.${cls}:checked`)).map((el) => el.value);
}

function activeChips(id) {
  const container = document.getElementById(id);
  if (!container) return [];
  return Array.from(container.querySelectorAll('.chip.active')).map((el) => el.getAttribute('data-val'));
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

  const searchEl = document.getElementById('search');
  const sortEl = document.getElementById('sort');
  const labelsEl = document.getElementById('lLabels');

  const query = searchEl && searchEl.value ? searchEl.value : '';
  const sortKey = sortEl ? sortEl.value : 'def';
  const showLabels = labelsEl ? labelsEl.checked : false;

  const filtered = filterProperties(PROPS, {
    types: getChecked('fType'),
    statuses: getChecked('fStatus'),
    bands: getChecked('fBand'),
    completions: getChecked('fComplete'),
    devs: activeChips('devChips'),
    corrs: activeChips('corrChips'),
    query
  });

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
      .bindPopup(buildPopupHtml(prop, CORR_TRANSIT))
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

buildChips('devChips', getDevelopers(PROPS));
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

/* Wire filters */
document.querySelectorAll('.fType,.fStatus,.fBand,.fComplete').forEach((el) => {
  el.addEventListener('change', renderProps);
});
document.getElementById('lLabels').addEventListener('change', renderProps);
document.getElementById('search').addEventListener('input', renderProps);
document.getElementById('sort').addEventListener('change', renderProps);
document.getElementById('reset').addEventListener('click', () => {
  document.querySelectorAll('.fType,.fStatus,.fBand,.fComplete').forEach((el) => {
    el.checked = true;
  });
  document.querySelectorAll('.chip').forEach((chip) => chip.classList.add('active'));
  document.getElementById('search').value = '';
  document.getElementById('sort').value = 'def';
  renderProps();
});

/* Collapsible panels + mobile default */
document.querySelectorAll('.collapse').forEach((btn) => {
  btn.addEventListener('click', function () {
    const panel = document.getElementById(this.getAttribute('data-target'));
    if (!panel) return;
    panel.classList.toggle('collapsed');
    this.textContent = panel.classList.contains('collapsed') ? '+' : '–';
  });
});
if (window.innerWidth < 820) {
  const verdictPanel = document.getElementById('verdict');
  if (verdictPanel) {
    verdictPanel.classList.add('collapsed');
    const verdictBtn = verdictPanel.querySelector('.collapse');
    if (verdictBtn) verdictBtn.textContent = '+';
  }
}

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
