import React, { useEffect, useRef, useState } from 'react';
import { Anchor, Compass, MapPin, Navigation, Rocket, ShieldAlert, Waves, X } from 'lucide-react';
import { HudSnapshot } from '../game/types';
import {
  GARUDA_BASE_BOUNDS,
  ISLAND_DEFS,
  LANDMARKS,
  MAINLAND_COAST_END,
  MAINLAND_COAST_START,
  OCEAN_REGIONS,
  OCEAN_WORLD_LIMIT,
  PORT_DEFS,
  RIVER_BRIDGE_ZS,
  RIVER_MAX_X,
  RIVER_MIN_X,
  SATPURA_LAKE_CENTER,
  SHIPPING_ROUTES,
  SPACEPORT_POS,
  StateRegionInfo,
  VINDHYA_PEAK_CENTER,
  WORLD_RADIUS,
  WORLD_STATE_REGIONS,
} from '../game/worldData';

interface FullMapModalProps {
  hud: HudSnapshot;
  onSetWaypoint: (x: number, z: number, label: string, fastTravel: boolean) => void;
  onOpenSpaceNav: () => void;
  onClose: () => void;
}

function formatDistance(dx: number, dz: number): string {
  const m = Math.round(Math.hypot(dx, dz));
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`;
}

export const FullMapModal: React.FC<FullMapModalProps> = ({
  hud,
  onSetWaypoint,
  onOpenSpaceNav,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mapScope, setMapScope] = useState<'ocean' | 'mainland'>('ocean');
  const [selectedRegion, setSelectedRegion] = useState<StateRegionInfo>(WORLD_STATE_REGIONS[0]);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const categories = [
    'All',
    'Island',
    'Harbour',
    'Metro',
    'Town',
    'Village',
    'Nature',
    'Industry',
    'Restricted',
    'Space',
  ];

  const filteredRegions =
    categoryFilter === 'All'
      ? WORLD_STATE_REGIONS
      : WORLD_STATE_REGIONS.filter((r) => r.category === categoryFilter);

  const mapExtent = mapScope === 'ocean' ? OCEAN_WORLD_LIMIT : WORLD_RADIUS;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const pad = 20;
    const usable = w - pad * 2;
    const extent = mapScope === 'ocean' ? OCEAN_WORLD_LIMIT : WORLD_RADIUS;
    const toPx = (wx: number, wz: number): [number, number] => [
      pad + ((wx + extent) / (extent * 2)) * usable,
      pad + ((wz + extent) / (extent * 2)) * usable,
    ];
    const scaleR = (meters: number) => (meters / (extent * 2)) * usable;

    // Deep Ocean Chart Backdrop
    ctx.fillStyle = mapScope === 'ocean' ? '#072235' : '#181410';
    ctx.fillRect(0, 0, w, h);

    // Navigation Graticule Grid
    ctx.strokeStyle = mapScope === 'ocean' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(214, 182, 141, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      const p = pad + (usable / 8) * i;
      ctx.beginPath();
      ctx.moveTo(p, pad);
      ctx.lineTo(p, h - pad);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pad, p);
      ctx.lineTo(w - pad, p);
      ctx.stroke();
    }

    if (mapScope === 'ocean') {
      // Playable Ocean Boundary Marker
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad, pad, usable, usable);
      ctx.restore();

      // 5 Ocean Region Labels & Sector Tints
      for (const reg of OCEAN_REGIONS) {
        const [rx, rz] = toPx(reg.centerX, reg.centerZ);
        ctx.fillStyle = `${reg.color}22`;
        ctx.beginPath();
        ctx.arc(rx, rz, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillStyle = '#7dd3fc';
        ctx.textAlign = 'center';
        ctx.fillText(reg.shortName.toUpperCase(), rx, rz);
      }

      // Dashed Maritime Shipping Routes
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.4;
      for (const route of SHIPPING_ROUTES) {
        const fromP = PORT_DEFS.find((p) => p.id === route.fromPortId);
        const toP = PORT_DEFS.find((p) => p.id === route.toPortId);
        if (!fromP || !toP) continue;
        const [x1, z1] = toPx(fromP.x, fromP.z);
        const [x2, z2] = toPx(toP.x, toP.z);
        ctx.beginPath();
        ctx.moveTo(x1, z1);
        ctx.lineTo(x2, z2);
        ctx.stroke();
      }
      ctx.restore();

      // Mainland Island (Indrapur Pradesh) Coastline + Beach Ring
      const [mx, mz] = toPx(0, 0);
      ctx.fillStyle = '#0e5273';
      ctx.beginPath();
      ctx.arc(mx, mz, scaleR(MAINLAND_COAST_END + 22), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4b483';
      ctx.beginPath();
      ctx.arc(mx, mz, scaleR(MAINLAND_COAST_END - 8), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d472c';
      ctx.beginPath();
      ctx.arc(mx, mz, scaleR(MAINLAND_COAST_START), 0, Math.PI * 2);
      ctx.fill();

      // Draw all 9 Fully Developed Visitable Islands to true scale
      for (const isl of ISLAND_DEFS) {
        const [ix, iz] = toPx(isl.x, isl.z);
        const outerR = Math.max(8, scaleR(isl.radius + 14));
        const beachR = Math.max(6, scaleR(isl.radius));
        const landR = Math.max(4.5, scaleR(isl.radius * 0.84));
        ctx.fillStyle = '#0e5b7d';
        ctx.beginPath();
        ctx.arc(ix, iz, outerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dfc18d';
        ctx.beginPath();
        ctx.arc(ix, iz, beachR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle =
          (isl.peakHeight || 0) > 20 ? '#3f5a38' : isl.id === 'isl_mahasagar_grand' ? '#475569' : '#3a6635';
        ctx.beginPath();
        ctx.arc(ix, iz, landR, 0, Math.PI * 2);
        ctx.fill();

        if ((isl.peakHeight || 0) > 18) {
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(ix, iz, landR * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Vindhya Mountains (62m climbable range)
    const [vx, vz] = toPx(VINDHYA_PEAK_CENTER.x, VINDHYA_PEAK_CENTER.z);
    const vRad = Math.max(7, scaleR(VINDHYA_PEAK_CENTER.radius));
    ctx.fillStyle = 'rgba(148, 163, 184, 0.52)';
    ctx.beginPath();
    ctx.arc(vx, vz, vRad, 0, Math.PI * 2);
    ctx.fill();

    // Satpura Dense Forest & Lake
    const [lx, lz] = toPx(SATPURA_LAKE_CENTER.x, SATPURA_LAKE_CENTER.z);
    const lRad = Math.max(4, scaleR(SATPURA_LAKE_CENTER.radius));
    ctx.fillStyle = 'rgba(22, 101, 52, 0.48)';
    ctx.beginPath();
    ctx.arc(lx, lz, lRad * 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0e7490';
    ctx.beginPath();
    ctx.arc(lx, lz, lRad, 0, Math.PI * 2);
    ctx.fill();

    // Garuda Restricted Defense Base
    const [gMinX, gMinZ] = toPx(GARUDA_BASE_BOUNDS.minX, GARUDA_BASE_BOUNDS.minZ);
    const [gMaxX, gMaxZ] = toPx(GARUDA_BASE_BOUNDS.maxX, GARUDA_BASE_BOUNDS.maxZ);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.fillRect(gMinX, gMinZ, gMaxX - gMinX, gMaxZ - gMinZ);
    ctx.strokeRect(gMinX, gMinZ, gMaxX - gMinX, gMaxZ - gMinZ);

    // Narmada River inside mainland
    const [rMinX, rTopZ] = toPx(RIVER_MIN_X, -MAINLAND_COAST_START);
    const [rMaxX, rBotZ] = toPx(RIVER_MAX_X, MAINLAND_COAST_START);
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(rMinX, rTopZ, Math.max(4, rMaxX - rMinX), rBotZ - rTopZ);

    // Mainland State Highways
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = mapScope === 'ocean' ? 1.2 : 2.5;
    const drawRoad = (x1: number, z1: number, x2: number, z2: number) => {
      const [px1, pz1] = toPx(x1, z1);
      const [px2, pz2] = toPx(x2, z2);
      ctx.beginPath();
      ctx.moveTo(px1, pz1);
      ctx.lineTo(px2, pz2);
      ctx.stroke();
    };
    drawRoad(0, -510, 0, 510);
    drawRoad(-510, 0, 510, 0);
    drawRoad(-420, -320, 420, -320);
    drawRoad(-420, 260, 420, 260);
    drawRoad(-360, -320, -360, 320);
    drawRoad(360, -340, 360, 300);

    // Narmada River Bridges
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = mapScope === 'ocean' ? 2 : 3.5;
    for (const bz of RIVER_BRIDGE_ZS) {
      drawRoad(RIVER_MIN_X - 10, bz, RIVER_MAX_X + 10, bz);
    }

    // Spaceport Launchpad Ring
    const [sx, sz] = toPx(SPACEPORT_POS.x, SPACEPORT_POS.z);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sx, sz, mapScope === 'ocean' ? 6 : 11, 0, Math.PI * 2);
    ctx.stroke();

    // Mainland Landmarks (shown clearly in mainland scope)
    if (mapScope === 'mainland') {
      for (const lm of LANDMARKS) {
        const [bx, bz] = toPx(lm.x, lm.z);
        ctx.fillStyle = lm.type === 'spaceport' ? '#22d3ee' : lm.type === 'military' ? '#ef4444' : '#e7c697';
        ctx.fillRect(bx - 2, bz - 2, 4, 4);
      }
    }

    // Ports & Harbours (teal square markers)
    for (const port of PORT_DEFS) {
      if (mapScope === 'mainland' && Math.hypot(port.x, port.z) > WORLD_RADIUS) continue;
      const [px, pz] = toPx(port.x, port.z);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(px - 2.5, pz - 2.5, 5, 5);
    }

    // Region & Island Nodes
    for (const r of WORLD_STATE_REGIONS) {
      if (mapScope === 'mainland' && (Math.abs(r.x) > WORLD_RADIUS || Math.abs(r.z) > WORLD_RADIUS)) continue;
      if (mapScope === 'ocean' && r.category !== 'Island' && r.category !== 'Harbour' && r.id !== 'reg_metro' && r.id !== 'reg_vindhya_peak' && r.id !== 'reg_spaceport') {
        continue;
      }
      const [rx, rz] = toPx(r.x, r.z);
      const isSelected = selectedRegion.id === r.id;
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(rx, rz, isSelected ? 7.5 : r.category === 'Island' ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
      if (isSelected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillStyle = '#fff6ea';
      ctx.textAlign = 'center';
      ctx.fillText(r.name.split(' ')[0], rx, rz - 8);
    }

    // Active GPS Waypoint
    if (hud.waypoint) {
      const [wx, wz] = toPx(hud.waypoint.x, hud.waypoint.z);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(wx, wz, 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player Live Marker
    const [px, pz] = toPx(hud.playerX, hud.playerZ);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, pz, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }, [hud.playerX, hud.playerZ, hud.waypoint, selectedRegion, mapScope]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const pad = 20;
    const usable = canvas.width - pad * 2;

    let closest: StateRegionInfo | null = null;
    let bestD = 34;
    for (const r of WORLD_STATE_REGIONS) {
      const rx = pad + ((r.x + mapExtent) / (mapExtent * 2)) * usable;
      const rz = pad + ((r.z + mapExtent) / (mapExtent * 2)) * usable;
      const d = Math.hypot(cx - rx, cy - rz);
      if (d < bestD) {
        bestD = d;
        closest = r;
      }
    }
    if (closest) setSelectedRegion(closest);
  };

  const travelToRegion = (reg: StateRegionInfo) => {
    const zOffset = reg.category === 'Harbour' || reg.id === 'reg_vindhya_peak' || reg.category === 'Island' ? 0 : 10;
    onSetWaypoint(reg.x, reg.z + zOffset, reg.name, true);
    onClose();
  };

  return (
    <div
      data-testid="full-map-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl border-2 border-amber-500/60 bg-[#140f0c] text-stone-100 shadow-2xl p-4 sm:p-5 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center text-cyan-300">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-wide text-amber-100">
                INDRAPUR PRADESH — STATE, MOUNTAINS &amp; 5-REGION OCEAN MAP
              </h2>
              <p className="text-[11px] text-stone-400">
                3.2 km × 3.2 km ocean archipelago • 5 Ocean Regions • 9 Visitable Islands • 13 Ports • 62m Climbable Peaks
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg overflow-hidden border border-stone-700 bg-stone-900">
              <button
                type="button"
                data-testid="map-scope-ocean"
                onClick={() => setMapScope('ocean')}
                className={`px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  mapScope === 'ocean' ? 'bg-cyan-600 text-white' : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                <Waves className="w-3.5 h-3.5" />
                Ocean &amp; Islands
              </button>
              <button
                type="button"
                data-testid="map-scope-mainland"
                onClick={() => setMapScope('mainland')}
                className={`px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                  mapScope === 'mainland' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                Mainland Zoom
              </button>
            </div>
            <button
              type="button"
              data-testid="full-map-space-btn"
              onClick={() => {
                onClose();
                onOpenSpaceNav();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white font-bold text-xs cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
              Space
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close State Map"
              className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main 2-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Interactive Map Canvas */}
          <div className="lg:col-span-7 flex flex-col gap-2">
            <div className="rounded-xl border border-cyan-500/35 bg-[#071a29] p-2">
              <canvas
                ref={canvasRef}
                width={520}
                height={520}
                onClick={handleCanvasClick}
                className="w-full aspect-square rounded-lg cursor-crosshair block"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400 px-1">
              <span>
                You: ({Math.round(hud.playerX)}, {Math.round(hud.playerZ)}) ·{' '}
                <strong className="text-cyan-300">{hud.currentIslandName || hud.oceanRegionName}</strong>
              </span>
              <span className="text-teal-300 flex items-center gap-1">
                <Anchor className="w-3 h-3" /> Teal Squares: 13 Ports
              </span>
              <span className="text-red-400 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" /> Red: Garuda Base (4★)
              </span>
            </div>
          </div>

          {/* Right Panel: Selected Region Details + Directory */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {/* Selected Region Action Card */}
            <div className="p-3.5 rounded-xl bg-stone-900 border border-amber-500/45 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-amber-200">{selectedRegion.name}</span>
                <span
                  className="text-[10px] font-bold uppercase px-2 py-0.5 rounded text-stone-950"
                  style={{ backgroundColor: selectedRegion.color }}
                >
                  {selectedRegion.category}
                </span>
              </div>
              <p className="text-xs text-stone-300">{selectedRegion.description}</p>
              <div className="text-[11px] text-cyan-300 font-semibold">
                Distance from you: {formatDistance(selectedRegion.x - hud.playerX, selectedRegion.z - hud.playerZ)}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  data-testid="full-map-gps-btn"
                  onClick={() => {
                    onSetWaypoint(selectedRegion.x, selectedRegion.z, selectedRegion.name, false);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Set GPS Beacon
                </button>
                <button
                  type="button"
                  data-testid="full-map-travel-btn"
                  onClick={() => travelToRegion(selectedRegion)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Fast Travel
                </button>
              </div>
            </div>

            {/* Category Filters */}
            <div className="flex flex-wrap gap-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-amber-500 text-stone-950'
                      : 'bg-stone-900 border border-stone-700 text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Scrollable Region & Island List */}
            <div className="flex-1 max-h-[300px] overflow-y-auto flex flex-col gap-1.5 pr-1">
              {filteredRegions.map((reg) => (
                <div
                  key={reg.id}
                  onClick={() => setSelectedRegion(reg)}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    selectedRegion.id === reg.id
                      ? 'bg-amber-500/15 border-amber-400'
                      : 'bg-stone-900/80 border-stone-800 hover:border-stone-600'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: reg.color }}
                      />
                      <span className="text-xs font-bold text-stone-100 truncate">{reg.name}</span>
                      <span className="text-[10px] text-cyan-400 font-mono shrink-0">
                        {formatDistance(reg.x - hud.playerX, reg.z - hud.playerZ)}
                      </span>
                    </div>
                    <div className="text-[10px] text-stone-400 truncate">{reg.description}</div>
                  </div>
                  <button
                    type="button"
                    data-testid={`fast-travel-${reg.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      travelToRegion(reg);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-[10px] font-bold shrink-0 cursor-pointer"
                  >
                    Go
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
