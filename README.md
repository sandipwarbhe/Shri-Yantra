# SHRI-YANTRA - Zero-Cost Geospatial Survey Instrument

Upload any paper map, align to satellite via control points, trace boundaries, export coordinates.

## Deploy to Vercel (Free)
1. Push repo to GitHub
2. Import on vercel.com → Framework: Vite → Deploy
3. Live at your-app.vercel.com

## Firebase Setup
1. Create project at console.firebase.google.com
2. Enable Firestore
3. Replace config in src/utils/firebase.js

## Local Dev
npm install && npm run dev

## Usage Flow
1. Upload paper map (JPG/PNG/PDF)
2. Add GCP pairs via split screen (tap paper → tap satellite)
3. Apply warp → paper map aligns to satellite
4. Draw/auto-detect boundary
5. Export GeoJSON / KML / PDF

Built with Leaflet + React + Vite + Zustand + Firebase
