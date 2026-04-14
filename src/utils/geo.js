// Haversine formula for distance between two lat/lng points
export function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dphi = ((lat2 - lat1) * Math.PI) / 180;
  const dlambda = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dphi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dlambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Calculate polygon perimeter using Haversine
export function calculatePerimeter(points) {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const next = (i + 1) % points.length;
    total += haversineDistance(
      points[i].lat, points[i].lng,
      points[next].lat, points[next].lng
    );
  }
  return total;
}

// Calculate polygon area using Shoelace formula with lat/lng
// Returns area in square meters
export function calculateArea(points) {
  if (points.length < 3) return 0;
  const R = 6371000;
  let area = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const lat1 = (points[i].lat * Math.PI) / 180;
    const lat2 = (points[j].lat * Math.PI) / 180;
    const lng1 = (points[i].lng * Math.PI) / 180;
    const lng2 = (points[j].lng * Math.PI) / 180;
    area += (lng2 - lng1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  area = Math.abs((area * R * R) / 2);
  return area;
}

// Convert sq meters to hectares
export function sqmToHectares(sqm) {
  return sqm / 10000;
}

// Format area display
export function formatArea(sqm) {
  const ha = sqmToHectares(sqm);
  if (ha >= 1) return `${ha.toFixed(4)} ha`;
  return `${sqm.toFixed(1)} m²`;
}

// Format perimeter display
export function formatPerimeter(m) {
  if (m >= 1000) return `${(m / 1000).toFixed(3)} km`;
  return `${m.toFixed(1)} m`;
}

// Compute similarity transform from 2 GCP pairs (scale + rotate + translate)
export function computeSimilarityTransform(gcps) {
  if (gcps.length < 2) return null;
  const [p1, p2] = gcps;
  const px1 = p1.paperPoint.x, py1 = p1.paperPoint.y;
  const px2 = p2.paperPoint.x, py2 = p2.paperPoint.y;
  const sx1 = p1.satellitePoint.lng, sy1 = p1.satellitePoint.lat;
  const sx2 = p2.satellitePoint.lng, sy2 = p2.satellitePoint.lat;

  const dpx = px2 - px1, dpy = py2 - py1;
  const dsx = sx2 - sx1, dsy = sy2 - sy1;

  const paperDist = Math.sqrt(dpx * dpx + dpy * dpy);
  const satDist = Math.sqrt(dsx * dsx + dsy * dsy);

  if (paperDist === 0) return null;

  const scale = satDist / paperDist;
  const paperAngle = Math.atan2(dpy, dpx);
  const satAngle = Math.atan2(dsy, dsx);
  const rotation = satAngle - paperAngle;

  const cos = Math.cos(rotation) * scale;
  const sin = Math.sin(rotation) * scale;

  const tx = sx1 - (cos * px1 - sin * py1);
  const ty = sy1 - (sin * px1 + cos * py1);

  return { cos, sin, tx, ty, scale, rotation };
}

// Compute affine transform from 3+ GCP pairs
export function computeAffineTransform(gcps) {
  if (gcps.length < 3) return computeSimilarityTransform(gcps);
  // Use least squares for affine: [lng, lat] = A * [x, y, 1]
  // Solve with first 3 points for simplicity
  const [p1, p2, p3] = gcps;
  const A = [
    [p1.paperPoint.x, p1.paperPoint.y, 1, 0, 0, 0],
    [0, 0, 0, p1.paperPoint.x, p1.paperPoint.y, 1],
    [p2.paperPoint.x, p2.paperPoint.y, 1, 0, 0, 0],
    [0, 0, 0, p2.paperPoint.x, p2.paperPoint.y, 1],
    [p3.paperPoint.x, p3.paperPoint.y, 1, 0, 0, 0],
    [0, 0, 0, p3.paperPoint.x, p3.paperPoint.y, 1],
  ];
  const b = [
    p1.satellitePoint.lng, p1.satellitePoint.lat,
    p2.satellitePoint.lng, p2.satellitePoint.lat,
    p3.satellitePoint.lng, p3.satellitePoint.lat,
  ];
  // Solve 6x6 system
  const x = solveLinear(A, b);
  if (!x) return computeSimilarityTransform(gcps);
  return {
    type: 'affine',
    a: x[0], b: x[1], c: x[2],
    d: x[3], e: x[4], f: x[5],
  };
}

// Simple Gaussian elimination for small systems
function solveLinear(A, b) {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[maxRow][col])) maxRow = row;
    }
    [M[col], M[maxRow]] = [M[maxRow], M[col]];
    if (Math.abs(M[col][col]) < 1e-10) return null;
    for (let row = col + 1; row < n; row++) {
      const factor = M[row][col] / M[col][col];
      for (let j = col; j <= n; j++) M[row][j] -= factor * M[col][j];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    x[i] = M[i][n] / M[i][i];
    for (let j = i - 1; j >= 0; j--) M[j][n] -= M[j][i] * x[i];
  }
  return x;
}

// Transform a paper point to lat/lng using computed transform
export function transformPoint(px, py, transform) {
  if (!transform) return null;
  if (transform.type === 'affine') {
    return {
      lng: transform.a * px + transform.b * py + transform.c,
      lat: transform.d * px + transform.e * py + transform.f,
    };
  }
  // Similarity
  const { cos, sin, tx, ty } = transform;
  return {
    lng: cos * px - sin * py + tx,
    lat: sin * px + cos * py + ty,
  };
}

// Export as GeoJSON
export function toGeoJSON(points, metadata = {}) {
  if (points.length < 3) return null;
  const coords = [...points, points[0]].map(p => [p.lng, p.lat]);
  return {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: {
        name: metadata.name || 'Survey Boundary',
        area_ha: metadata.area || 0,
        perimeter_m: metadata.perimeter || 0,
        created: new Date().toISOString(),
        source: 'Shri-Yantra',
      },
      geometry: { type: 'Polygon', coordinates: [coords] },
    }],
  };
}

// Export as KML
export function toKML(points, metadata = {}) {
  if (points.length < 3) return null;
  const coords = [...points, points[0]].map(p => `${p.lng},${p.lat},0`).join('\n          ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${metadata.name || 'Survey Boundary'}</name>
    <description>Generated by Shri-Yantra | Area: ${metadata.area?.toFixed(4)} ha | Perimeter: ${metadata.perimeter?.toFixed(1)} m</description>
    <Style id="surveyStyle">
      <LineStyle><color>ff07c1ff</color><width>3</width></LineStyle>
      <PolyStyle><color>4007c1ff</color></PolyStyle>
    </Style>
    <Placemark>
      <name>${metadata.name || 'Boundary'}</name>
      <styleUrl>#surveyStyle</styleUrl>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>
          ${coords}
            </coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;
}

// Download helper
export function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
