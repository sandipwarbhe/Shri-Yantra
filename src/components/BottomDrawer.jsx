import React, { useEffect, useRef } from 'react';
import useAppStore from '../store/useAppStore';

export default function BottomDrawer() {
  const { logs, drawerOpen, setDrawer } = useAppStore();
  const isOpen = drawerOpen === 'bottom';
  const logRef = useRef();

  useEffect(() => {
    if (isOpen && logRef.current) {
      logRef.current.scrollTop = 0;
    }
  }, [logs, isOpen]);

  return (
    <>
      {isOpen && <div className="drawer-backdrop" style={{ zIndex: 998 }} onClick={() => setDrawer(null)} />}
      
      {/* Log toggle button - always visible */}
      <button
        className="hud-btn"
        style={{
          position: 'fixed', bottom: isOpen ? 'calc(40vh + 8px)' : 8,
          right: 8, zIndex: 901, fontSize: 10,
          transition: 'bottom 0.3s cubic-bezier(0.4,0,0.2,1)',
          minWidth: 44, padding: '0 10px', gap: 4,
        }}
        onClick={() => setDrawer(isOpen ? null : 'bottom')}
      >
        <BlinkDot />
        LOG
      </button>

      <div className={`drawer bottom ${isOpen ? 'open' : ''}`} style={{ zIndex: 999 }}>
        {/* Terminal header */}
        <div style={{
          padding: '8px 14px', borderBottom: '1px solid #222',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          position: 'sticky', top: 0, background: 'var(--black-panel)', zIndex: 1,
        }}>
          <div style={{ fontFamily: 'var(--font-brand)', fontSize: 10, letterSpacing: '0.15em', color: 'var(--amber)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <BlinkDot />
            FIELD LOG TERMINAL
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: '#444' }}>
              {logs.length} entries
            </span>
            <button className="hud-btn" style={{ minWidth: 32, minHeight: 32, padding: 0, fontSize: 14 }}
              onClick={() => setDrawer(null)}>×</button>
          </div>
        </div>

        {/* Log entries */}
        <div ref={logRef} style={{ padding: '8px 14px', overflow: 'hidden' }}>
          {logs.length === 0 ? (
            <div className="terminal-line" style={{ color: '#333' }}>
              [SY_BOOT] Shri-Yantra initialized...
            </div>
          ) : (
            logs.map(log => (
              <div key={log.id} className={`terminal-line ${log.type}`} style={{ display: 'flex', gap: 10 }}>
                <span style={{ color: '#444', flexShrink: 0 }}>[{log.time}]</span>
                <span>{log.message}</span>
              </div>
            ))
          )}
          {/* Blinking cursor */}
          <div className="terminal-line" style={{ color: 'var(--amber)' }}>
            █<span style={{ animation: 'blink 1s step-end infinite' }}>_</span>
          </div>
        </div>
      </div>
    </>
  );
}

function BlinkDot() {
  return (
    <span style={{
      display: 'inline-block', width: 6, height: 6,
      borderRadius: '50%', background: 'var(--green-ok)',
      animation: 'blink 1.5s ease infinite',
    }} />
  );
}
