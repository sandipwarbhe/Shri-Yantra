import React, { useEffect, useRef, useState, useCallback } from 'react';
import { MapContainer, TileLayer, useMapEvents, Polygon, Polyline, Marker, useMap, ImageOverlay } from 'react-leaflet';
import L from 'leaflet';
import useAppStore from '../store/useAppStore';
import { calculateArea, calculatePerimeter, computeAffineTransform, transformPoint } from '../utils/geo';

// Vertex marker icon
const makeVertexIcon = (index, dragging = false) => L.divIcon({
  className: '',
  html: `<div style="
    width:18px;height:18px;border-radius:50%;
    border:2px solid ${dragging ? '#fff' : '#FFC107'};
    background:rgba(255,193,7,0.4);
    box-shadow:0 0 8px #FFC107;
    cursor:grab;
  "></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

export default function MainMap() {
  const {
    mapCenter, mapZoom, setMapView,
    paperMap, paperMapOpacity,
    gcps, boundaryPoints, addBoundaryPoint, updateBoundaryPoint,
    detectedBoundary, setDetectedBoundary, acceptDetectedBoundary,
    boundaryLocked, lockBoundary,
    setMetrics, area, perimeter,
    mode, setMode,
    gridVisible, addLog,
  } = useAppStore();

  const [warpBounds, setWarpBounds] = useState(null);
  const [mapRef, setMapRef] = useState(null);
  const canvasRef = useRef();

  // Compute warped image bounds from GCPs
  useEffect(() => {
    if (gcps.length < 2 || !paperMap) return;
    const transform = computeAffineTransform(gcps);
    if (!transform) return;
    // Get image corners and transform them
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth, h = img.naturalHeight;
      const corners = [
        transformPoint(0, 0, transform),
        transformPoint(w, 0, transform),
        transformPoint(w, h, transform),
        transformPoint(0, h, transform),
      ].filter(Boolean);
      if (corners.length === 4) {
        const lats = corners.map(c => c.lat);
        const lngs = corners.map(c => c.lng);
        const bounds = [
          [Math.min(...lats), Math.min(...lngs)],
          [Math.max(...lats), Math.max(...lngs)],
        ];
        setWarpBounds(bounds);
        addLog('WARP_APPLIED: Image georeferenced', 'ok');
      }
    };
    img.src = paperMap.dataUrl;
  }, [gcps, paperMap]);

  // Update metrics when boundary changes
  useEffect(() => {
    if (boundaryPoints.length >= 3) {
      const a = calculateArea(boundaryPoints);
      const p = calculatePerimeter(boundaryPoints);
      setMetrics(a, p);
    }
  }, [boundaryPoints]);

  // Run edge detection on paper map for auto boundary
  const runEdgeDetection = useCallback(async () => {
    if (!paperMap || gcps.length < 2) {
      addLog('EDGE_DETECT: Need paper map + 2 GCPs first', 'warn');
      return;
    }
    addLog('EDGE_DETECT: Running Canny algorithm...', 'info');
    const transform = computeAffineTransform(gcps);
    if (!transform) return;

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = 0.5; // downsample for speed
      canvas.width = img.naturalWidth * scale;
      canvas.height = img.naturalHeight * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const edges = cannyEdgeDetect(imageData);
      const points = extractPolygonFromEdges(edges, canvas.width, canvas.height, scale);
      // Transform to lat/lng
      const latlngs = points.map(p => {
        const t = transformPoint(p.x, p.y, transform);
        return t ? { lat: t.lat, lng: t.lng } : null;
      }).filter(Boolean);
      if (latlngs.length > 3) {
        setDetectedBoundary(latlngs);
        addLog(`EDGE_DETECT: ${latlngs.length} boundary vertices found`, 'ok');
      } else {
        addLog('EDGE_DETECT: Low confidence - draw manually', 'warn');
      }
    };
    img.src = paperMap.dataUrl;
  }, [paperMap, gcps]);

  const isBoundaryMode = mode === 'boundary';

  return (
    <div style={{ position: 'fixed', inset: 0, top: 48 }}>
      <MapContainer
        center={mapCenter}
        zoom={mapZoom}
        style={{ width: '100%', height: '100%' }}
        zoomControl={false}
        whenCreated={setMapRef}
      >
        {/* Satellite tiles */}
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          attribution="Esri World Imagery"
          maxZoom={19}
        />

        {/* Warped paper map overlay */}
        {warpBounds && paperMap && (
          <ImageOverlay
            url={paperMap.dataUrl}
            bounds={warpBounds}
            opacity={paperMapOpacity}
            zIndex={200}
          />
        )}

        {/* Detected boundary (suggestion) */}
        {detectedBoundary.length > 2 && (
          <Polygon
            positions={detectedBoundary}
            color="#00BFFF"
            weight={2}
            dashArray="6 4"
            fillOpacity={0.08}
          />
        )}

        {/* Actual boundary */}
        {boundaryPoints.length > 1 && (
          <Polygon
            positions={boundaryPoints}
            color="#FFC107"
            weight={2.5}
            fillColor="#FFC107"
            fillOpacity={0.12}
          />
        )}

        {/* Boundary vertex markers */}
        {!boundaryLocked && isBoundaryMode && boundaryPoints.map((pt, i) => (
          <DraggableVertex key={i} position={pt} index={i} />
        ))}

        {/* Click handler */}
        <MapEventHandler
          mode={mode}
          locked={boundaryLocked}
          onAddPoint={addBoundaryPoint}
        />

        {/* Map view sync */}
        <MapViewSync onMove={setMapView} />

        {/* Grid overlay */}
        {gridVisible && <GridOverlay />}
      </MapContainer>

      {/* Boundary mode toolbar */}
      {isBoundaryMode && (
        <BoundaryToolbar
          onEdgeDetect={runEdgeDetection}
          hasDetected={detectedBoundary.length > 2}
          onAcceptDetected={acceptDetectedBoundary}
          pointCount={boundaryPoints.length}
          onLock={lockBoundary}
          onDone={() => setMode('map')}
        />
      )}

      {/* Floating action button for boundary mode */}
      {mode === 'map' && !boundaryLocked && (
        <FloatingModeButton onActivate={() => setMode('boundary')} />
      )}
    </div>
  );
}

function DraggableVertex({ position, index }) {
  const { updateBoundaryPoint, removeBoundaryPoint } = useAppStore();
  return (
    <Marker
      position={position}
      icon={makeVertexIcon(index)}
      draggable={true}
      eventHandlers={{
        dragend: (e) => updateBoundaryPoint(index, e.target.getLatLng()),
        dblclick: () => useAppStore.getState().removeBoundaryPoint(index),
      }}
    />
  );
}

function MapEventHandler({ mode, locked, onAddPoint }) {
  useMapEvents({
    click: (e) => {
      if (mode === 'boundary' && !locked) {
        onAddPoint(e.latlng);
      }
    },
  });
  return null;
}

function MapViewSync({ onMove }) {
  const map = useMap();
  useMapEvents({
    moveend: () => {
      const c = map.getCenter();
      onMove([c.lat, c.lng], map.getZoom());
    },
  });
  return null;
}

function GridOverlay() {
  const map = useMap();
  const canvasRef = useRef();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const drawGrid = () => {
      const size = map.getSize();
      canvas.width = size.x;
      canvas.height = size.y;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = 'rgba(255,193,7,0.2)';
      ctx.lineWidth = 0.5;
      const spacing = 60;
      for (let x = 0; x < canvas.width; x += spacing) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += spacing) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }
    };

    drawGrid();
    map.on('moveend zoomend resize', drawGrid);
    return () => map.off('moveend zoomend resize', drawGrid);
  }, [map]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute', top: 0, left: 0,
        pointerEvents: 'none', zIndex: 400,
      }}
    />
  );
}

function BoundaryToolbar({ onEdgeDetect, hasDetected, onAcceptDetected, pointCount, onLock, onDone }) {
  return (
    <div style={{
      position: 'absolute', bottom: 60, left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex', gap: 8, zIndex: 800,
      background: 'rgba(0,0,0,0.9)', padding: '8px 12px',
      border: '1px solid #333', borderRadius: 6,
      backdropFilter: 'blur(8px)',
    }}>
      <button className="hud-btn" style={{ fontSize: 10 }} onClick={onEdgeDetect}>
        🔍 AUTO DETECT
      </button>
      {hasDetected && (
        <button className="hud-btn success" style={{ fontSize: 10 }} onClick={onAcceptDetected}>
          ✓ ACCEPT
        </button>
      )}
      {pointCount >= 3 && (
        <button className="hud-btn active" style={{ fontSize: 10 }} onClick={onLock}>
          🔒 LOCK ({pointCount}pts)
        </button>
      )}
      <button className="hud-btn" style={{ fontSize: 10 }} onClick={onDone}>
        DONE
      </button>
    </div>
  );
}

function FloatingModeButton({ onActivate }) {
  return (
    <button
      className="hud-btn animate-glowPulse"
      style={{
        position: 'absolute', bottom: 70, right: 60,
        zIndex: 800, minWidth: 52, minHeight: 52,
        borderRadius: '50%', padding: 0, fontSize: 20,
        border: '1px solid var(--amber)',
      }}
      onClick={onActivate}
      title="Draw Boundary"
    >
      ✏️
    </button>
  );
}

// Simple Canny-like edge detection
function cannyEdgeDetect(imageData) {
  const { data, width, height } = imageData;
  const gray = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    gray[i] = (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114);
  }
  // Sobel
  const edges = new Uint8Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const gx = -gray[(y-1)*width+(x-1)] - 2*gray[y*width+(x-1)] - gray[(y+1)*width+(x-1)]
               + gray[(y-1)*width+(x+1)] + 2*gray[y*width+(x+1)] + gray[(y+1)*width+(x+1)];
      const gy = -gray[(y-1)*width+(x-1)] - 2*gray[(y-1)*width+x] - gray[(y-1)*width+(x+1)]
               + gray[(y+1)*width+(x-1)] + 2*gray[(y+1)*width+x] + gray[(y+1)*width+(x+1)];
      const mag = Math.sqrt(gx*gx + gy*gy);
      edges[y*width+x] = mag > 40 ? 255 : 0;
    }
  }
  return { edges, width, height };
}

// Extract simplified polygon from edge map
function extractPolygonFromEdges(edgeData, width, height, scale) {
  const { edges } = edgeData;
  const points = [];
  // Sample edge points on a grid, take outermost ones
  const step = Math.max(4, Math.floor(Math.min(width, height) / 40));
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      if (edges[y * width + x] > 0) {
        points.push({ x: x / scale, y: y / scale });
      }
    }
  }
  // Compute convex hull for clean polygon
  return convexHull(points);
}

// Graham scan convex hull
function convexHull(points) {
  if (points.length < 3) return points;
  points.sort((a, b) => a.x !== b.x ? a.x - b.x : a.y - b.y);
  const cross = (O, A, B) => (A.x - O.x) * (B.y - O.y) - (A.y - O.y) * (B.x - O.x);
  const lower = [], upper = [];
  for (const p of points) {
    while (lower.length >= 2 && cross(lower[lower.length-2], lower[lower.length-1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    while (upper.length >= 2 && cross(upper[upper.length-2], upper[upper.length-1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop(); lower.pop();
  // Simplify - take every Nth point for manageable polygon
  const hull = [...lower, ...upper];
  const step = Math.max(1, Math.floor(hull.length / 20));
  return hull.filter((_, i) => i % step === 0);
}
