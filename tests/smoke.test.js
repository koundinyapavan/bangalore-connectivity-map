import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { METRO, KRIDE, ROADS, PRR_IC } from '../data/transit.js';
import { BOTTLE, HUBS, SCHOOLS, HOSP } from '../data/context.js';
import { PROPS, TYPECOLOR, CORR_TRANSIT } from '../data/properties.js';
import {
  CORRIDORS,
  bandOverlap,
  projYear,
  compBucket,
  getDevelopers,
  filterProperties,
  sortProperties,
  buildPopupHtml,
  buildRowHtml
} from '../js/filters.js';
import { createBasemaps, createAllLayers } from '../js/layers.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

function assertValidCoord(lat, lng, label) {
  assert.equal(typeof lat, 'number', `${label}: lat must be a number`);
  assert.equal(typeof lng, 'number', `${label}: lng must be a number`);
  assert.ok(lat >= 12.5 && lat <= 13.5, `${label}: lat ${lat} out of Bengaluru bounds`);
  assert.ok(lng >= 77.2 && lng <= 78.0, `${label}: lng ${lng} out of Bengaluru bounds`);
}

function createLeafletMock() {
  function makeLayerItem(kind, args) {
    return {
      kind,
      args,
      tooltips: [],
      popups: [],
      bindTooltip(text, opts) {
        this.tooltips.push({ text, opts });
        return this;
      },
      bindPopup(html) {
        this.popups.push(html);
        return this;
      },
      addTo(group) {
        group.layers.push(this);
        return this;
      }
    };
  }

  return {
    tileLayer(url, opts) {
      return { kind: 'tileLayer', url, opts };
    },
    layerGroup() {
      return { kind: 'layerGroup', layers: [] };
    },
    markerClusterGroup(opts) {
      return { kind: 'markerClusterGroup', opts, layers: [] };
    },
    polyline(latlngs, opts) {
      return makeLayerItem('polyline', { latlngs, opts });
    },
    circleMarker(latlng, opts) {
      return makeLayerItem('circleMarker', { latlng, opts });
    },
    circle(latlng, opts) {
      return makeLayerItem('circle', { latlng, opts });
    },
    marker(latlng, opts) {
      return makeLayerItem('marker', { latlng, opts });
    },
    divIcon(opts) {
      return { kind: 'divIcon', opts };
    }
  };
}

test('transit data integrity', () => {
  assert.equal(METRO.length, 7);
  for (const line of METRO) {
    assert.ok(['op', 'uc', 'pl'].includes(line.status), `Invalid metro status: ${line.status}`);
    assert.ok(line.pts.length >= 2, `${line.name} must have >= 2 stations`);
    for (const [name, lat, lng] of line.pts) {
      assertValidCoord(lat, lng, `Metro ${line.name} / ${name}`);
    }
  }

  assert.equal(KRIDE.length, 4);
  for (const line of KRIDE) {
    assert.ok(line.pts.length >= 2, `${line.name} must have >= 2 stations`);
    for (const [name, lat, lng] of line.pts) {
      assertValidCoord(lat, lng, `KRIDE ${line.name} / ${name}`);
    }
  }

  assert.equal(ROADS.length, 4);
  for (const road of ROADS) {
    assert.ok(road.pts.length >= 2, `${road.name} must have >= 2 points`);
    for (const [lat, lng] of road.pts) {
      assertValidCoord(lat, lng, `Road ${road.name}`);
    }
  }

  assert.equal(PRR_IC.length, 10);
  for (const [name, lat, lng] of PRR_IC) {
    assertValidCoord(lat, lng, `PRR_IC ${name}`);
  }
});

test('context data integrity', () => {
  assert.equal(BOTTLE.length, 5);
  assert.equal(HUBS.length, 4);
  assert.equal(SCHOOLS.length, 7);
  assert.equal(HOSP.length, 7);

  for (const [groupName, items] of [
    ['BOTTLE', BOTTLE],
    ['HUBS', HUBS],
    ['SCHOOLS', SCHOOLS],
    ['HOSP', HOSP]
  ]) {
    for (const [name, lat, lng] of items) {
      assertValidCoord(lat, lng, `${groupName} / ${name}`);
    }
  }
});

test('property data integrity', () => {
  assert.ok(PROPS.length >= 150, `Expected >= 150 properties, got ${PROPS.length}`);
  for (const prop of PROPS) {
    assert.ok(prop.name && prop.dev && prop.area, 'Property must have name, dev, and area');
    assert.ok(prop.type in TYPECOLOR, `Unknown property type: ${prop.type}`);
    assert.ok(['ready', 'uc'].includes(prop.status), `Invalid status: ${prop.status}`);
    assert.ok(prop.corr in CORR_TRANSIT, `Unknown corridor: ${prop.corr}`);
    assert.ok(prop.min <= prop.max, `${prop.name}: min (${prop.min}) > max (${prop.max})`);
    assertValidCoord(prop.lat, prop.lng, prop.name);
  }
});

test('filters and sorting helpers', () => {
  assert.equal(bandOverlap(['lo'], 1.0, 2.5), true);
  assert.equal(bandOverlap(['lo'], 4.0, 6.0), false);
  assert.equal(bandOverlap(['mid'], 2.5, 4.0), true);
  assert.equal(bandOverlap(['hi'], 5.0, 7.0), true);

  assert.equal(projYear({ status: 'ready', poss: 'Ready' }), 2025);
  assert.equal(projYear({ status: 'uc', poss: 'Dec 2030' }), 2030);
  assert.equal(compBucket({ status: 'ready', poss: 'Ready' }), 'ready');
  assert.equal(compBucket({ status: 'uc', poss: 'Dec 2027' }), 'y2728');
  assert.equal(compBucket({ status: 'uc', poss: 'Dec 2030' }), 'y2931');
  assert.equal(compBucket({ status: 'uc', poss: '~2033' }), 'y32');

  const allDevs = getDevelopers(PROPS);
  assert.ok(allDevs.includes('Prestige') && allDevs.includes('Sobha'));

  const all = filterProperties(PROPS, {
    types: ['villa', 'apartment', 'plot'],
    statuses: ['ready', 'uc'],
    bands: ['lo', 'mid', 'hi'],
    completions: ['ready', 'y2728', 'y2931', 'y32'],
    devs: allDevs,
    corrs: CORRIDORS,
    query: ''
  });
  assert.equal(all.length, PROPS.length);

  const northVillas = filterProperties(PROPS, {
    types: ['villa'],
    statuses: ['ready', 'uc'],
    bands: ['lo', 'mid', 'hi'],
    completions: ['ready', 'y2728', 'y2931', 'y32'],
    devs: [],
    corrs: ['North'],
    query: 'Sobha'
  });
  assert.ok(northVillas.length >= 2);
  assert.ok(northVillas.every((p) => p.type === 'villa' && p.corr === 'North' && p.dev === 'Sobha'));

  const byMin = sortProperties(PROPS, 'pmin');
  assert.ok(byMin[0].min <= byMin[byMin.length - 1].min);

  const byName = sortProperties(PROPS, 'name');
  assert.ok(byName[0].name.localeCompare(byName[1].name) <= 0);

  const sample = PROPS[0];
  const popupHtml = buildPopupHtml(sample, CORR_TRANSIT);
  assert.ok(popupHtml.includes(sample.name));
  assert.ok(popupHtml.includes(CORR_TRANSIT[sample.corr]));

  const rowHtml = buildRowHtml(sample, 0, TYPECOLOR);
  assert.ok(rowHtml.includes('data-idx="0"'));
  assert.ok(!rowHtml.includes('onclick='), 'Row HTML should use event delegation, not inline onclick');
});

test('layers module builds all transit, context, and property layers', () => {
  const L = createLeafletMock();

  const basemaps = createBasemaps(L);
  assert.deepEqual(Object.keys(basemaps), ['light', 'dark', 'sat']);

  const layers = createAllLayers(L, {
    metro: METRO,
    kride: KRIDE,
    roads: ROADS,
    prrInterchanges: PRR_IC,
    bottlenecks: BOTTLE,
    hubs: HUBS,
    schools: SCHOOLS,
    hospitals: HOSP
  });

  const expectedMetroCount = METRO.length + METRO.reduce((sum, l) => sum + l.pts.length, 0);
  const expectedKrideCount = KRIDE.length + KRIDE.reduce((sum, l) => sum + l.pts.length, 0);
  const expectedRoadsCount = ROADS.length + PRR_IC.length;

  assert.equal(layers.metroLayer.layers.length, expectedMetroCount);
  assert.equal(layers.krideLayer.layers.length, expectedKrideCount);
  assert.equal(layers.roadsLayer.layers.length, expectedRoadsCount);
  assert.equal(layers.bottLayer.layers.length, BOTTLE.length);
  assert.equal(layers.ringsLayer.layers.length, HUBS.length * 3);
  assert.equal(layers.schoolLayer.layers.length, SCHOOLS.length);
  assert.equal(layers.hospLayer.layers.length, HOSP.length);
  assert.equal(layers.propLayer.kind, 'markerClusterGroup');
});

test('index.html loads ES module entry point and contains required DOM IDs', () => {
  const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('<script type="module" src="js/app.js"></script>'));
  assert.ok(!html.includes('<script src="data.js"></script>'));
  assert.ok(!html.includes('<script src="app.js"></script>'));

  const requiredIds = [
    'app', 'map', 'mapStage', 'verdict', 'controls', 'search', 'mobileSearch',
    'sort', 'reset', 'devChips', 'corrChips', 'lLabels', 'lMetro', 'lKride',
    'lRoads', 'lBott', 'lRings', 'lSchools', 'lHosp', 'layerBar',
    'count', 'lcount', 'sheetCount', 'listBody', 'sheetHandle',
    'sidebarCollapseBtn', 'sidebarExpandBtn', 'mobileFilterBtn', 'mobileGuideBtn',
    'filterBadge', 'mobileFilterBadge'
  ];
  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `index.html missing element id="${id}"`);
  }
});
