import React, { useEffect } from 'react';
import 'leaflet/dist/leaflet.css';
import useAppStore from './store/useAppStore';
import TopBar from './components/TopBar';
import MainMap from './components/MainMap';
import GCPSplitScreen from './components/GCPSplitScreen';
import LeftDrawer from './components/LeftDrawer';
import BottomDrawer from './components/BottomDrawer';
import ExportPanel from './components/ExportPanel';
import { trackSession } from './utils/firebase';
import L from 'leaflet';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

export default function App() {
  const { mode, addLog } = useAppStore();

  useEffect(() => {
    const msgs = [
      { msg: 'SHRI-YANTRA v1.0 INITIALIZED', type: 'ok', delay: 300 },
      { msg: 'LEAFLET ENGINE: READY', type: 'ok', delay: 600 },
      { msg: 'ESRI SATELLITE TILES: CONNECTED', type: 'ok', delay: 900 },
      { msg: 'HAVERSINE MODULE: LOADED', type: 'ok', delay: 1100 },
      { msg: 'GPS_SIGNAL: WAITING...', type: 'info', delay: 1400 },
      { msg: 'READY FOR SURVEY OPERATIONS', type: 'ok', delay: 1700 },
    ];
    msgs.forEach(({ msg, type, delay }) => setTimeout(() => addLog(msg, type), delay));
    setTimeout(() => trackSession(), 2000);
  }, []);

  return (
    <div style={{ width: '100%', height: '100%', background: '#000', overflow: 'hidden' }}>
      {/* Scanline overlay */}
      <div style={{
        position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9999,
        background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.04) 2px, rgba(0,0,0,0.04) 4px)',
      }} />

      <TopBar />

      {mode === 'gcp' ? (
        <GCPSplitScreen />
      ) : (
        <div style={{ position: 'fixed', inset: 0, top: 48 }}>
          <MainMap />
        </div>
      )}

      {mode === 'export' && <ExportPanel />}

      <LeftDrawer />
      <BottomDrawer />
      <ModeHint mode={mode} />
    </div>
  );
}

function ModeHint({ mode }) {
  const hints = {
    boundary: 'TAP MAP TO ADD POINTS · DRAG TO MOVE · DBL-TAP TO DELETE',
    gcp: 'TAP PAPER MAP FIRST → THEN MATCHING SATELLITE POINT',
  };
  const hint = hints[mode];
  if (!hint) return null;
  return (
    <div style={{
      position: 'fixed', top: 56, left: '50%', transform: 'translateX(-50%)',
      zIndex: 850, background: 'rgba(0,0,0,0.88)',
      border: '1px solid #2a2a2a', borderRadius: 3,
      padding: '4px 14px',
      fontFamily: 'var(--font-mono)', fontSize: 9,
      color: '#555', letterSpacing: '0.08em',
      whiteSpace: 'nowrap', pointerEvents: 'none',
    }}>
      {hint}
    </div>
  );
}
