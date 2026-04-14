import React from 'react';
import useAppStore from '../store/useAppStore';
import { formatArea, formatPerimeter } from '../utils/geo';

export default function TopBar() {
  const { area, perimeter, mode, projectName, setDrawer, drawerOpen, toggleGrid, gridVisible, boundaryPoints } = useAppStore();
  const hasData = boundaryPoints.length >= 3;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0,
      height: 48, background: 'rgba(0,0,0,0.95)',
      borderBottom: '1px solid #222',
      zIndex: 900, display: 'flex', alignItems: 'center',
      padding: '0 10px', gap: 10,
      backdropFilter: 'blur(12px)',
    }}>
      {/* Menu button */}
      <button className="hud-btn" style={{ minWidth: 44, padding: 0 }}
        onClick={() => setDrawer(drawerOpen === 'left' ? null : 'left')}>
        <MenuIcon />
      </button>

      {/* Brand */}
      <div style={{ fontFamily: 'var(--font-brand)', fontSize: 13, letterSpacing: '0.15em', color: 'var(--amber)', whiteSpace: 'nowrap' }}>
        SY
      </div>

      {/* Divider */}
      <div style={{ width: 1, height: 24, background: '#333' }} />

      {/* Telemetry */}
      <div style={{ display: 'flex', gap: 12, flex: 1, overflow: 'hidden' }}>
        <TelemetryItem
          label="AREA"
          value={hasData ? formatArea(area) : '---'}
          active={hasData}
        />
        <TelemetryItem
          label="PERIM"
          value={hasData ? formatPerimeter(perimeter) : '---'}
          active={hasData}
        />
        <TelemetryItem
          label="PTS"
          value={boundaryPoints.length}
          active={boundaryPoints.length > 0}
        />
      </div>

      {/* Mode indicator */}
      <ModeChip mode={mode} />

      {/* Grid toggle */}
      <button className={`hud-btn ${gridVisible ? 'active' : ''}`}
        style={{ minWidth: 44, padding: 0, fontSize: 16 }}
        onClick={toggleGrid}
        title="Toggle Grid">
        ⊞
      </button>
    </div>
  );
}

function TelemetryItem({ label, value, active }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <span style={{ fontFamily: 'var(--font-brand)', fontSize: 8, letterSpacing: '0.1em', color: '#555', lineHeight: 1 }}>
        {label}
      </span>
      <span style={{
        fontFamily: 'var(--font-mono)', fontSize: 12,
        color: active ? 'var(--amber)' : '#444', lineHeight: 1.2,
        whiteSpace: 'nowrap',
      }}>
        {value}
      </span>
    </div>
  );
}

function ModeChip({ mode }) {
  const colors = {
    map: '#444',
    gcp: 'var(--blue-info)',
    boundary: 'var(--amber)',
    export: 'var(--green-ok)',
  };
  return (
    <div style={{
      fontFamily: 'var(--font-brand)', fontSize: 8,
      letterSpacing: '0.1em', padding: '3px 7px',
      border: `1px solid ${colors[mode] || '#444'}`,
      color: colors[mode] || '#444',
      borderRadius: 2, whiteSpace: 'nowrap',
    }}>
      {mode.toUpperCase()}
    </div>
  );
}

function MenuIcon() {
  return (
    <svg width="18" height="14" viewBox="0 0 18 14" fill="none">
      <rect y="0" width="18" height="2" fill="currentColor"/>
      <rect y="6" width="14" height="2" fill="currentColor"/>
      <rect y="12" width="18" height="2" fill="currentColor"/>
    </svg>
  );
}
