import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const generateId = () => Math.random().toString(36).substr(2, 9);

const useAppStore = create(
  persist(
    (set, get) => ({
      // App mode
      mode: 'map', // 'map' | 'gcp' | 'boundary' | 'export'
      
      // Map state
      mapCenter: [20.4625, 79.3192], // Chandrapur default
      mapZoom: 15,
      
      // Paper map
      paperMap: null, // { dataUrl, name, type }
      paperMapOpacity: 0.7,
      ghostMode: false,
      
      // GCP pairs
      gcps: [], // [{ id, paperPoint: {x,y}, satellitePoint: {lat,lng}, label }]
      pendingGCP: null, // { step: 'paper'|'satellite', paperPoint }
      
      // Boundary
      boundaryPoints: [], // [{lat, lng}]
      detectedBoundary: [], // from edge detection
      boundaryLocked: false,
      
      // Telemetry
      area: 0, // hectares
      perimeter: 0, // meters
      
      // Field log
      logs: [],
      
      // UI state
      drawerOpen: null, // 'left' | 'bottom' | null
      gridVisible: false,
      
      // Projects
      projects: [],
      currentProjectId: null,
      projectName: 'Untitled Survey',
      
      // Actions
      setMode: (mode) => {
        set({ mode });
        get().addLog(`MODE_CHANGE → ${mode.toUpperCase()}`, 'info');
      },
      
      setMapView: (center, zoom) => set({ mapCenter: center, mapZoom: zoom }),
      
      setPaperMap: (data) => {
        set({ paperMap: data, paperMapOpacity: 0.7 });
        get().addLog(`MAP_LOADED: ${data?.name || 'unknown'}`, 'ok');
      },
      
      toggleGhost: () => {
        const ghost = !get().ghostMode;
        set({ ghostMode: ghost, paperMapOpacity: ghost ? 0.2 : 0.8 });
        get().addLog(`GHOST_MODE: ${ghost ? 'ON (20%)' : 'OFF (80%)'}`, 'info');
      },
      
      setPaperMapOpacity: (v) => set({ paperMapOpacity: v }),
      
      // GCP management
      startGCPPair: () => {
        set({ pendingGCP: { step: 'paper', paperPoint: null } });
        get().addLog(`GCP_${get().gcps.length + 1}: AWAITING PAPER POINT...`, 'info');
      },
      
      setPaperPoint: (point) => {
        const pending = get().pendingGCP;
        if (!pending) return;
        set({ pendingGCP: { step: 'satellite', paperPoint: point } });
        get().addLog(`GCP_PAPER_POINT: (${point.x.toFixed(0)}, ${point.y.toFixed(0)}) ✓`, 'ok');
      },
      
      setSatellitePoint: (latlng) => {
        const pending = get().pendingGCP;
        if (!pending || pending.step !== 'satellite') return;
        const newGCP = {
          id: generateId(),
          label: `GCP-${get().gcps.length + 1}`,
          paperPoint: pending.paperPoint,
          satellitePoint: latlng,
        };
        set(state => ({
          gcps: [...state.gcps, newGCP],
          pendingGCP: null,
        }));
        get().addLog(`GCP_${get().gcps.length}_PAIRED ✓ [${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}]`, 'ok');
      },
      
      removeGCP: (id) => {
        set(state => ({ gcps: state.gcps.filter(g => g.id !== id) }));
        get().addLog('GCP_REMOVED', 'warn');
      },
      
      clearGCPs: () => {
        set({ gcps: [], pendingGCP: null });
        get().addLog('ALL_GCPs_CLEARED', 'warn');
      },
      
      // Boundary
      addBoundaryPoint: (latlng) => {
        set(state => ({ boundaryPoints: [...state.boundaryPoints, latlng] }));
      },
      
      updateBoundaryPoint: (index, latlng) => {
        set(state => {
          const pts = [...state.boundaryPoints];
          pts[index] = latlng;
          return { boundaryPoints: pts };
        });
      },
      
      removeBoundaryPoint: (index) => {
        set(state => ({
          boundaryPoints: state.boundaryPoints.filter((_, i) => i !== index)
        }));
      },
      
      setDetectedBoundary: (points) => {
        set({ detectedBoundary: points });
        get().addLog(`EDGE_DETECTION: ${points.length} vertices found`, 'ok');
      },
      
      acceptDetectedBoundary: () => {
        set(state => ({ boundaryPoints: [...state.detectedBoundary], detectedBoundary: [] }));
        get().addLog('DETECTED_BOUNDARY_ACCEPTED', 'ok');
      },
      
      lockBoundary: () => {
        set({ boundaryLocked: true });
        get().addLog('BOUNDARY_LOCKED ✓', 'ok');
      },
      
      unlockBoundary: () => {
        set({ boundaryLocked: false });
        get().addLog('BOUNDARY_UNLOCKED', 'warn');
      },
      
      clearBoundary: () => {
        set({ boundaryPoints: [], detectedBoundary: [], boundaryLocked: false, area: 0, perimeter: 0 });
        get().addLog('BOUNDARY_CLEARED', 'warn');
      },
      
      setMetrics: (area, perimeter) => set({ area, perimeter }),
      
      // Field log
      addLog: (message, type = 'default') => {
        const entry = {
          id: generateId(),
          time: new Date().toLocaleTimeString('en-IN', { hour12: false }),
          message,
          type,
        };
        set(state => ({
          logs: [entry, ...state.logs].slice(0, 100) // keep last 100
        }));
      },
      
      // UI
      setDrawer: (drawer) => set({ drawerOpen: drawer }),
      toggleGrid: () => set(state => ({ gridVisible: !state.gridVisible })),
      
      // Project management
      saveProject: () => {
        const state = get();
        const project = {
          id: state.currentProjectId || generateId(),
          name: state.projectName,
          savedAt: new Date().toISOString(),
          mapCenter: state.mapCenter,
          mapZoom: state.mapZoom,
          paperMap: state.paperMap,
          gcps: state.gcps,
          boundaryPoints: state.boundaryPoints,
          boundaryLocked: state.boundaryLocked,
          area: state.area,
          perimeter: state.perimeter,
        };
        set(state => {
          const existing = state.projects.findIndex(p => p.id === project.id);
          const projects = [...state.projects];
          if (existing >= 0) projects[existing] = project;
          else projects.unshift(project);
          return { projects, currentProjectId: project.id };
        });
        get().addLog(`PROJECT_SAVED: "${project.name}"`, 'ok');
        return project;
      },
      
      loadProject: (id) => {
        const project = get().projects.find(p => p.id === id);
        if (!project) return;
        set({
          currentProjectId: project.id,
          projectName: project.name,
          mapCenter: project.mapCenter,
          mapZoom: project.mapZoom,
          paperMap: project.paperMap,
          gcps: project.gcps || [],
          boundaryPoints: project.boundaryPoints || [],
          boundaryLocked: project.boundaryLocked || false,
          area: project.area || 0,
          perimeter: project.perimeter || 0,
          mode: 'map',
        });
        get().addLog(`PROJECT_LOADED: "${project.name}"`, 'ok');
      },
      
      deleteProject: (id) => {
        set(state => ({ projects: state.projects.filter(p => p.id !== id) }));
        get().addLog('PROJECT_DELETED', 'warn');
      },
      
      newProject: () => {
        set({
          currentProjectId: null,
          projectName: 'Untitled Survey',
          paperMap: null,
          gcps: [],
          pendingGCP: null,
          boundaryPoints: [],
          detectedBoundary: [],
          boundaryLocked: false,
          area: 0,
          perimeter: 0,
          mode: 'map',
        });
        get().addLog('NEW_PROJECT_INITIALIZED', 'info');
      },
      
      setProjectName: (name) => set({ projectName: name }),
    }),
    {
      name: 'shri-yantra-storage',
      partialize: (state) => ({
        projects: state.projects,
        mapCenter: state.mapCenter,
        mapZoom: state.mapZoom,
      }),
    }
  )
);

export default useAppStore;
