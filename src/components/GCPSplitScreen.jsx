import React, { useRef, useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, useMapEvents, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import useAppStore from '../store/useAppStore';
import { computeAffineTransform } from '../utils/geo';

// Custom amber GCP marker
const makeGCPIcon = (label, confirmed = false) => L.divIcon({
  className: '',
  html: `<div style="
    width:28px;height:28px;border-radius:50%;
    border:2px solid ${confirmed ? '#00FF88' : '#FFC107'};
    background:${confirmed ? 'rgba(0,255,136,0.25)' : 'rgba(255,193,7,0.25)'};
    display:flex;align-items:center;justify-content:center;
    font-family:'Orbitron',sans-serif;font-size:9px;
    color:${confirmed ? '#00FF88' : '#FFC107'};
    box-shadow:0 0 10px ${confirmed ? '#00FF88' : '#FFC107'};
    cursor:crosshair;
  ">${label}</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export default function GCPSplitScreen() {
  const {
    paperMap, gcps, pendingGCP,
    setPaperPoint, setSatellitePoint,
    mapCenter, mapZoom, setMapView,
    addLog, setMode,
  } = useAppStore();

  const paperCanvasRef = useRef();
  const [paperSize, setPaperSize] = useState({ w: 0, h: 0 });
  const [paperImg, setPaperImg] = useState(null);
  const [satMap, setSatMap] = useState(null);
  const [crosshairSat, setCrosshairSat] = useState(null);

  // Load paper map image
  useEffect(() => {
    if (!paperMap?.dataUrl) return;
    const img = new Image();
    img.onload = () => {
      setPaperImg(img);
      setPaperSize({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = paperMap.dataUrl;
  }, [paperMap]);

  // Draw paper map on canvas
  useEffect(() => {
    const canvas = paperCanvasRef.current;
    if (!canvas || !paperImg) return;
    const ctx = canvas.getContext('2d');
    const { w, h } = paperSize;
    // Scale to fit container
    const container = canvas.parentElement;
    const maxW = container.clientWidth;
    const maxH = container.clientHeight;
    const scale = Math.min(maxW / w, maxH / h, 1);
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(paperImg, 0, 0, canvas.width, canvas.height);
    // Draw existing GCP points
    gcps.forEach((gcp, i) => {
      const px = gcp.paperPoint.x * scale;
      const py = gcp.paperPoint.y * scale;
      drawPaperGCP(ctx, px, py, i + 1, true);
    });
    // Draw pending GCP paper point if set
    if (pendingGCP?.step === 'satellite' && pendingGCP?.paperPoint) {
      const px = pendingGCP.paperPoint.x * scale;
      const py = pendingGCP.paperPoint.y * scale;
      drawPaperGCP(ctx, px, py, gcps.length + 1, false);
    }
  }, [paperImg, paperSize, gcps, pendingGCP]);

  const drawPaperGCP = (ctx, x, y, label, confirmed) => {
    const color = confirmed ? '#00FF88' : '#FFC107';
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = confirmed ? 'rgba(0,255,136,0.2)' : 'rgba(255,193,7,0.2)';
    ctx.fill();
    // Crosshair lines
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x, y + 14); ctx.stroke();
    // Label
    ctx.fillStyle = color;
    ctx.font = "bold 10px 'Orbitron', monospace";
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y - 14);
  };

  const handleCanvasClick = useCallback((e) => {
    if (!pendingGCP || pendingGCP.step !== 'paper') return;
    const canvas = paperCanvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = paperSize.w / canvas.width;
    const scaleY = paperSize.h / canvas.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    setPaperPoint({ x, y });
  }, [pendingGCP, paperSize, setPaperPoint]);

  const handleSatelliteClick = useCallback((latlng) => {
    if (!pendingGCP || pendingGCP.step !== 'satellite') return;
    setSatellitePoint(latlng);
  }, [pendingGCP, setSatellitePoint]);

  const isPaperStep = pendingGCP?.step === 'paper';
  const isSatStep = pendingGCP?.step === 'satellite';

  return (
    <div style={{
      position: 'fixed', inset: 0, top: 48,
      display: 'flex', flexDirection: 'column',
      background: '#000',
    }}>
      {/* Instructions banner */}
      {pendingGCP && (
        <div style={{
          position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)',
          zIndex: 800, background: 'rgba(0,0,0,0.9)',
          border: '1px solid var(--amber)', borderRadius: 4,
          padding: '6px 16px', fontFamily: 'var(--font-brand)',
          fontSize: 10, letterSpacing: '0.1em', color: 'var(--amber)',
          whiteSpace: 'nowrap', marginTop: 8,
        }}>
          {isPaperStep ? `↑ TAP LANDMARK ON PAPER MAP` : `↓ TAP SAME LANDMARK ON SATELLITE`}
        </div>
      )}

      {/* TOP: Paper map */}
      <div style={{
        flex: 1, position: 'relative', overflow: 'hidden',
        borderBottom: `2px solid ${isPaperStep ? 'var(--amber)' : '#222'}`,
        transition: 'border-color 0.2s',
      }}>
        <PanelLabel label="PAPER MAP" active={isPaperStep} />
        {paperMap ? (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <canvas
              ref={paperCanvasRef}
              onClick={handleCanvasClick}
              style={{
                cursor: isPaperStep ? 'crosshair' : 'default',
                maxWidth: '100%', maxHeight: '100%',
              }}
            />
          </div>
        ) : (
          <EmptyState label="UPLOAD A PAPER MAP TO BEGIN" />
        )}
      </div>

      {/* BOTTOM: Satellite map */}
      <div style={{
        flex: 1, position: 'relative',
        border: `2px solid ${isSatStep ? 'var(--amber)' : 'transparent'}`,
        transition: 'border-color 0.2s',
      }}>
        <PanelLabel label="SATELLITE" active={isSatStep} />
        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          style={{ width: '100%', height: '100%' }}
          zoomControl={false}
          attributionControl={true}
          whenCreated={setSatMap}
        >
          <TileLayer
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution="Esri World Imagery"
            maxZoom={19}
          />
          <SatelliteClickHandler onMapClick={handleSatelliteClick} onMove={setCrosshairSat} />
          {/* Confirmed GCP markers */}
          {gcps.map((gcp, i) => (
            <Marker
              key={gcp.id}
              position={[gcp.satellitePoint.lat, gcp.satellitePoint.lng]}
              icon={makeGCPIcon(i + 1, true)}
            >
              <Popup>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#000' }}>
                  GCP-{i + 1}<br />
                  {gcp.satellitePoint.lat.toFixed(6)}<br />
                  {gcp.satellitePoint.lng.toFixed(6)}
                </div>
              </Popup>
            </Marker>
          ))}
          {/* Crosshair dot while placing */}
          {isSatStep && crosshairSat && (
            <Circle center={crosshairSat} radius={2} color="#FFC107" fillColor="#FFC107" fillOpacity={0.8} />
          )}
        </MapContainer>
        {/* Center crosshair */}
        {isSatStep && <CenterCrosshair />}
      </div>

      {/* Bottom action bar */}
      <div style={{
        height: 52, background: 'rgba(0,0,0,0.95)', borderTop: '1px solid #222',
        display: 'flex', alignItems: 'center', padding: '0 12px', gap: 10,
        flexShrink: 0,
      }}>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: '#555', flex: 1 }}>
          GCPs: {gcps.length}/6 {gcps.length >= 2 ? '· WARP READY' : '· Need 2 min'}
        </div>
        {gcps.length >= 2 && (
          <button className="hud-btn success" style={{ fontSize: 11 }}
            onClick={() => setMode('boundary')}>
            APPLY WARP →
          </button>
        )}
        <button className="hud-btn" style={{ fontSize: 11 }}
          onClick={() => setMode('map')}>
          ← BACK
        </button>
      </div>
    </div>
  );
}

function SatelliteClickHandler({ onMapClick, onMove }) {
  useMapEvents({
    click: (e) => onMapClick(e.latlng),
    mousemove: (e) => onMove(e.latlng),
    touchmove: (e) => onMove(e.latlng),
  });
  return null;
}

function CenterCrosshair() {
  return (
    <div style={{
      position: 'absolute', top: '50%', left: '50%',
      transform: 'translate(-50%, -50%)',
      pointerEvents: 'none', zIndex: 500,
    }}>
      <div style={{ position: 'relative', width: 24, height: 24 }}>
        <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 1, background: 'var(--amber)', opacity: 0.9 }} />
        <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: 'var(--amber)', opacity: 0.9 }} />
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: 6, height: 6, borderRadius: '50%', background: 'var(--amber)', boxShadow: '0 0 8px var(--amber)' }} />
      </div>
    </div>
  );
}

function PanelLabel({ label, active }) {
  return (
    <div style={{
      position: 'absolute', top: 6, left: 8,
      fontFamily: 'var(--font-brand)', fontSize: 9,
      letterSpacing: '0.15em', color: active ? 'var(--amber)' : '#333',
      zIndex: 500, pointerEvents: 'none',
      transition: 'color 0.2s',
    }}>
      {active && <span style={{ marginRight: 6, color: 'var(--amber)' }}>▶</span>}
      {label}
    </div>
  );
}

function EmptyState({ label }) {
  return (
    <div style={{
      position: 'absolute', inset: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: 8,
    }}>
      <div style={{ fontFamily: 'var(--font-brand)', fontSize: 10, letterSpacing: '0.15em', color: '#333' }}>
        {label}
      </div>
    </div>
  );
}
