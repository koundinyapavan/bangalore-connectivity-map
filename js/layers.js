export const METRO_DASH = {
  op: null,
  uc: '8,7',
  pl: '3,7'
};

export function createBasemaps(L) {
  return {
    light: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors'
    }),
    dark: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      maxNativeZoom: 16,
      attribution: 'Tiles © Esri'
    }),
    sat: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      maxNativeZoom: 19,
      attribution: 'Imagery © Esri, Maxar'
    })
  };
}

export function createTransitLayers(L, { metro, kride, roads, prrInterchanges }) {
  const metroLayer = L.layerGroup();
  const krideLayer = L.layerGroup();
  const roadsLayer = L.layerGroup();

  metro.forEach((line) => {
    L.polyline(
      line.pts.map((p) => [p[1], p[2]]),
      {
        color: line.color,
        weight: 5,
        opacity: line.status === 'pl' ? 0.6 : 0.9,
        dashArray: METRO_DASH[line.status]
      }
    )
      .bindTooltip(line.name, { sticky: true })
      .addTo(metroLayer);

    line.pts.forEach((p) => {
      L.circleMarker([p[1], p[2]], {
        radius: 3.4,
        color: '#fff',
        weight: 1,
        fillColor: line.color,
        fillOpacity: 1
      })
        .bindTooltip(`${p[0]} · ${line.name}`, { direction: 'top' })
        .addTo(metroLayer);
    });
  });

  kride.forEach((line) => {
    L.polyline(
      line.pts.map((p) => [p[1], p[2]]),
      {
        color: line.color,
        weight: 4,
        opacity: 0.85,
        dashArray: '6,6'
      }
    )
      .bindTooltip(line.name, { sticky: true })
      .addTo(krideLayer);

    line.pts.forEach((p) => {
      L.circleMarker([p[1], p[2]], {
        radius: 3,
        color: '#fff',
        weight: 1,
        fillColor: line.color,
        fillOpacity: 1
      })
        .bindTooltip(`${p[0]} · ${line.name}`, { direction: 'top' })
        .addTo(krideLayer);
    });
  });

  roads.forEach((road) => {
    L.polyline(road.pts, {
      color: road.color,
      weight: 4,
      opacity: 0.9,
      dashArray: road.dash
    })
      .bindTooltip(road.name, { sticky: true })
      .addTo(roadsLayer);
  });

  prrInterchanges.forEach((ic) => {
    L.circleMarker([ic[1], ic[2]], {
      radius: 4,
      color: '#fff',
      weight: 1,
      fillColor: '#8d99ae',
      fillOpacity: 1
    })
      .bindTooltip(`${ic[0]} — PRR interchange`, { direction: 'top' })
      .addTo(roadsLayer);
  });

  return { metroLayer, krideLayer, roadsLayer };
}

export function createContextLayers(L, { bottlenecks, hubs, schools, hospitals }) {
  const bottLayer = L.layerGroup();
  const ringsLayer = L.layerGroup();
  const schoolLayer = L.layerGroup();
  const hospLayer = L.layerGroup();

  bottlenecks.forEach((b) => {
    L.marker([b[1], b[2]], {
      icon: L.divIcon({
        className: '',
        html: '<div style="width:14px;height:14px;background:#e63946;border:2px solid #fff;border-radius:50%;text-align:center;color:#fff;font-size:10px;line-height:12px;font-weight:900">!</div>',
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      })
    })
      .bindPopup(`<b>${b[0]}</b><br>Severe peak-hour choke point`)
      .addTo(bottLayer);
  });

  hubs.forEach((h) => {
    L.circle([h[1], h[2]], {
      radius: 5000,
      color: '#4a9eff',
      weight: 1,
      fill: true,
      fillOpacity: 0.05,
      dashArray: '4,5'
    }).addTo(ringsLayer);

    L.circle([h[1], h[2]], {
      radius: 10000,
      color: '#4a9eff',
      weight: 1,
      fill: false,
      dashArray: '2,6',
      opacity: 0.5
    }).addTo(ringsLayer);

    L.marker([h[1], h[2]], {
      icon: L.divIcon({
        className: '',
        html: '<div style="width:11px;height:11px;background:#111;border:2px solid #fff;transform:rotate(45deg)"></div>',
        iconSize: [11, 11],
        iconAnchor: [6, 6]
      })
    })
      .bindPopup(`<b>${h[0]}</b><br>Tech hub · 5 km &amp; 10 km rings`)
      .bindTooltip(h[0], { direction: 'top' })
      .addTo(ringsLayer);
  });

  schools.forEach((s) => {
    L.marker([s[1], s[2]], {
      icon: L.divIcon({
        className: '',
        html: '<div style="width:12px;height:12px;background:#2a9d8f;border:1px solid #fff;border-radius:2px"></div>',
        iconSize: [12, 12],
        iconAnchor: [6, 6]
      })
    })
      .bindPopup(`<b>${s[0]}</b><br>International school`)
      .bindTooltip(s[0], { direction: 'top' })
      .addTo(schoolLayer);
  });

  hospitals.forEach((h) => {
    L.marker([h[1], h[2]], {
      icon: L.divIcon({
        className: '',
        html: '<div style="width:13px;height:13px;background:#fff;border:1px solid #c1121f;color:#c1121f;font-size:11px;line-height:12px;text-align:center;font-weight:900">+</div>',
        iconSize: [13, 13],
        iconAnchor: [6, 6]
      })
    })
      .bindPopup(`<b>${h[0]}</b><br>Multispecialty hospital`)
      .bindTooltip(h[0], { direction: 'top' })
      .addTo(hospLayer);
  });

  return { bottLayer, ringsLayer, schoolLayer, hospLayer };
}

export function createPropertyLayer(L) {
  return L.markerClusterGroup({
    chunkedLoading: true,
    maxClusterRadius: 46,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    disableClusteringAtZoom: 15
  });
}

export function createAllLayers(L, data) {
  const transit = createTransitLayers(L, data);
  const context = createContextLayers(L, data);
  const propLayer = createPropertyLayer(L);
  return { ...transit, ...context, propLayer };
}
