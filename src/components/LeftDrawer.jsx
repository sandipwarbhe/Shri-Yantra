import React, { useRef } from 'react';
import useAppStore from '../store/useAppStore';
import { trackMapUpload } from '../utils/firebase';

export default function LeftDrawer() {
  const {
    drawerOpen, setDrawer, mode, setMode,
    paperMap, setPaperMap, toggleGhost, ghostMode,
    gcps, clearGCPs, startGCPPair, pendingGCP,
    boundaryPoints, clearBoundary, lockBoundary, boundaryLocked, unlockBoundary,
    projects, loadProject, saveProject, newProject, deleteProject, projectName, setProjectName,
    addLog,
  } = useAppStore();

  const fileRef = useRef();
  const isOpen = drawerOpen === 'left';

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setPaperMap({ dataUrl: ev.target.result, name: file.name, type: file.type });
      trackMapUpload(file.name);
      setDrawer(null);
    };
    // For PDF, we'd need pdf.js - for now handle image
    if (file.type === 'application/pdf') {
      addLog('PDF_DETECTED: Converting first page...', 'info');
      // PDF handling via pdf.js - will render first page to canvas
      handlePDFUpload(file, setPaperMap, addLog, setDrawer);
    } else {
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  return (
    <>
      {isOpen && <div className="drawer-backdrop" onClick={() => setDrawer(null)} />}
      <div className={`drawer left ${isOpen ? 'open' : ''}`}>
        {/* Header */}
        <div style={{
          padding: '14px 14px 10px',
          borderBottom: '1px solid #222',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ fontFamily: 'var(--font-brand)', fontSize: 14, letterSpacing: '0.15em', color: 'var(--amber)' }}>
            SHRI·YANTRA
          </div>
          <button className="hud-btn" style={{ minWidth: 36, minHeight: 36, padding: 0, fontSize: 18 }}
            onClick={() => setDrawer(null)}>×</button>
        </div>

        <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Project name */}
          <Section title="PROJECT">
            <input
              value={projectName}
              onChange={e => setProjectName(e.target.value)}
              style={{ width: '100%', fontSize: 12 }}
              placeholder="Survey name..."
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button className="hud-btn success" style={{ flex: 1, fontSize: 11 }}
                onClick={() => { saveProject(); addLog('PROJECT_SAVED', 'ok'); }}>
                💾 SAVE
              </button>
              <button className="hud-btn" style={{ flex: 1, fontSize: 11 }}
                onClick={() => { newProject(); setDrawer(null); }}>
                + NEW
              </button>
            </div>
          </Section>

          {/* Paper map */}
          <Section title="PAPER MAP">
            <button className="hud-btn" style={{ width: '100%', fontSize: 11 }}
              onClick={() => fileRef.current?.click()}>
              📂 UPLOAD MAP (JPG/PNG/PDF)
            </button>
            <input ref={fileRef} type="file" accept="image/*,.pdf" style={{ display: 'none' }}
              onChange={handleFileUpload} />
            {paperMap && (
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--green-ok)' }}>
                  ✓ {paperMap.name?.substring(0, 28)}
                </div>
                <button className={`hud-btn ${ghostMode ? 'active' : ''}`} style={{ width: '100%', fontSize: 11 }}
                  onClick={toggleGhost}>
                  👻 GHOST TOGGLE {ghostMode ? '(20%)' : '(80%)'}
                </button>
              </div>
            )}
          </Section>

          {/* GCP Control */}
          <Section title={`GCP PAIRS (${gcps.length})`}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {gcps.length < 6 && (
                <button
                  className={`hud-btn ${pendingGCP ? 'active' : ''}`}
                  style={{ width: '100%', fontSize: 11 }}
                  onClick={() => { startGCPPair(); setMode('gcp'); setDrawer(null); }}>
                  {pendingGCP ? `⟳ PLACING GCP-${gcps.length + 1}...` : `+ ADD GCP PAIR`}
                </button>
              )}
              {gcps.length >= 2 && (
                <button className="hud-btn success" style={{ width: '100%', fontSize: 11 }}
                  onClick={() => { setMode('boundary'); setDrawer(null); }}>
                  ✓ APPLY WARP → BOUNDARY
                </button>
              )}
              {gcps.length > 0 && (
                <>
                  {gcps.map((g, i) => (
                    <GCPItem key={g.id} gcp={g} index={i} onRemove={() => useAppStore.getState().removeGCP(g.id)} />
                  ))}
                  <button className="hud-btn danger" style={{ width: '100%', fontSize: 11 }}
                    onClick={clearGCPs}>
                    🗑 CLEAR ALL GCPs
                  </button>
                </>
              )}
              {gcps.length < 2 && (
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: '#444', textAlign: 'center', padding: '4px 0' }}>
                  Min 2 pairs required
                </div>
              )}
            </div>
          </Section>

          {/* Boundary */}
          <Section title={`BOUNDARY (${boundaryPoints.length} pts)`}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {!boundaryLocked ? (
                <>
                  <button className="hud-btn" style={{ width: '100%', fontSize: 11 }}
                    onClick={() => { setMode('boundary'); setDrawer(null); }}>
                    ✏️ DRAW BOUNDARY
                  </button>
                  {boundaryPoints.length >= 3 && (
                    <button className="hud-btn success" style={{ width: '100%', fontSize: 11 }}
                      onClick={lockBoundary}>
                      🔒 LOCK BOUNDARY
                    </button>
                  )}
                </>
              ) : (
                <>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--green-ok)', textAlign: 'center' }}>
                    🔒 BOUNDARY LOCKED
                  </div>
                  <button className="hud-btn" style={{ width: '100%', fontSize: 11 }}
                    onClick={unlockBoundary}>
                    🔓 UNLOCK
                  </button>
                  <button className="hud-btn success" style={{ width: '100%', fontSize: 11 }}
                    onClick={() => { setMode('export'); setDrawer(null); }}>
                    📤 EXPORT
                  </button>
                </>
              )}
              {boundaryPoints.length > 0 && (
                <button className="hud-btn danger" style={{ width: '100%', fontSize: 11 }}
                  onClick={clearBoundary}>
                  🗑 CLEAR BOUNDARY
                </button>
              )}
            </div>
          </Section>

          {/* Saved projects */}
          {projects.length > 0 && (
            <Section title={`SAVED (${projects.length})`}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 160, overflowY: 'auto' }}>
                {projects.map(p => (
                  <div key={p.id} style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '6px 8px', background: 'var(--black-surface)',
                    border: '1px solid #222', borderRadius: 3,
                  }}>
                    <div style={{ flex: 1, overflow: 'hidden' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--amber)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.name}
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: '#555' }}>
                        {new Date(p.savedAt).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                    <button className="hud-btn" style={{ minWidth: 36, minHeight: 32, padding: 0, fontSize: 10 }}
                      onClick={() => { loadProject(p.id); setDrawer(null); }}>
                      ▶
                    </button>
                    <button className="hud-btn danger" style={{ minWidth: 36, minHeight: 32, padding: 0, fontSize: 10 }}
                      onClick={() => deleteProject(p.id)}>
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Version */}
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: '#333', textAlign: 'center', paddingTop: 8 }}>
            SHRI-YANTRA v1.0 · ZERO-COST GEO TOOL
          </div>
        </div>
      </div>
    </>
  );
}

function Section({ title, children }) {
  return (
    <div className="panel">
      <div className="panel-header">
        <span style={{ width: 6, height: 6, background: 'var(--amber)', borderRadius: '50%', flexShrink: 0 }} />
        {title}
      </div>
      <div style={{ padding: '10px 10px' }}>
        {children}
      </div>
    </div>
  );
}

function GCPItem({ gcp, index, onRemove }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      padding: '4px 8px', background: 'var(--black-surface)',
      border: '1px solid #333', borderRadius: 3,
    }}>
      <span style={{
        fontFamily: 'var(--font-brand)', fontSize: 9,
        background: 'var(--amber)', color: '#000',
        padding: '1px 5px', borderRadius: 2, flexShrink: 0,
      }}>
        {index + 1}
      </span>
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--green-ok)' }}>
          SAT: {gcp.satellitePoint.lat.toFixed(4)},{gcp.satellitePoint.lng.toFixed(4)}
        </div>
      </div>
      <button className="hud-btn danger" style={{ minWidth: 28, minHeight: 28, padding: 0, fontSize: 11 }}
        onClick={onRemove}>✕</button>
    </div>
  );
}

// PDF upload handler using pdf.js
async function handlePDFUpload(file, setPaperMap, addLog, setDrawer) {
  try {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;
    
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    
    const scale = 2.0;
    const viewport = page.getViewport({ scale });
    
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;
    
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setPaperMap({ dataUrl, name: file.name, type: 'image/jpeg' });
    setDrawer(null);
    addLog(`PDF_CONVERTED: Page 1 rendered at 2x scale`, 'ok');
  } catch (e) {
    addLog(`PDF_ERROR: ${e.message}`, 'warn');
    addLog('Try uploading as JPG/PNG instead', 'warn');
  }
}
