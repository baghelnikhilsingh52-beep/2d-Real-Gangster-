import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  Compass,
  Eye,
  Home,
  MapPin,
  Navigation,
  Rocket,
  RotateCcw,
  ShieldAlert,
  Waves,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { HudSnapshot, MegaWorldProgressState } from '../game/types';
import {
  GARUDA_BASE_BOUNDS,
  ISLAND_DEFS,
  LANDMARKS,
  MAINLAND_COAST_END,
  MAINLAND_COAST_START,
  OCEAN_REGIONS,
  OCEAN_WORLD_LIMIT,
  PORT_DEFS,
  PROPERTY_CATALOG,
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
import {
  CITY_GOVERNMENTS,
  computeExplorationProgress,
  MEGA_DISTRICTS,
  SECRET_LOCATIONS,
} from '../game/megaWorld';

interface FullMapModalProps {
  hud: HudSnapshot;
  ownedProperties?: string[];
  megaProgress?: MegaWorldProgressState;
  onSetWaypoint: (x: number, z: number, label: string, fastTravel: boolean) => void;
  onOpenSpaceNav: () => void;
  onClose: () => void;
}

interface MapTargetItem {
  id: string;
  name: string;
  x: number;
  z: number;
  category: string;
  color: string;
  description: string;
  badge?: string;
}

function formatDistance(dx: number, dz: number): string {
  const m = Math.round(Math.hypot(dx, dz));
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`;
}

export const FullMapModal: React.FC<FullMapModalProps> = ({
  hud,
  ownedProperties = [],
  megaProgress,
  onSetWaypoint,
  onOpenSpaceNav,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mapScope, setMapScope] = useState<'ocean' | 'mainland'>('ocean');
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panZ, setPanZ] = useState(0);
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; px: number; pz: number; moved: boolean }>({
    active: false,
    sx: 0,
    sy: 0,
    px: 0,
    pz: 0,
    moved: false,
  });

  // Layer toggles
  const [showDistricts, setShowDistricts] = useState(true);
  const [showIslands, setShowIslands] = useState(true);
  const [showProperties, setShowProperties] = useState(true);
  const [showSecrets, setShowSecrets] = useState(true);
  const [showTransit, setShowTransit] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedItem, setSelectedItem] = useState<MapTargetItem>({
    id: WORLD_STATE_REGIONS[0].id,
    name: WORLD_STATE_REGIONS[0].name,
    x: WORLD_STATE_REGIONS[0].x,
    z: WORLD_STATE_REGIONS[0].z,
    category: WORLD_STATE_REGIONS[0].category,
    color: WORLD_STATE_REGIONS[0].color,
    description: WORLD_STATE_REGIONS[0].description,
  });

  const discoveredSecrets = new Set(megaProgress?.discoveredSecrets || []);
  const exploration = megaProgress
    ? computeExplorationProgress(megaProgress)
    : {
        discoveredDistricts: 1,
        totalDistricts: MEGA_DISTRICTS.length,
        discoveredSecrets: 0,
        totalSecrets: SECRET_LOCATIONS.length,
        collectedDocuments: 0,
        totalDocuments: 12,
        percent: 5,
      };

  const categories = [
    'All',
    'Metro',
    'Island',
    'Secrets',
    'Real Estate',
    'Harbour',
    'Nature',
    'Industry',
    'Restricted',
    'Space',
  ];

  // Unified searchable directory combining Regions, 19 Mega-Districts, 13 Islands, Properties, and 16 Secrets
  const directoryItems: MapTargetItem[] = (() => {
    const list: MapTargetItem[] = WORLD_STATE_REGIONS.map((r: StateRegionInfo) => ({
      id: r.id,
      name: r.name,
      x: r.x,
      z: r.z,
      category: r.category,
      color: r.color,
      description: r.description,
    }));

    for (const p of PROPERTY_CATALOG) {
      const owned = ownedProperties.includes(p.id);
      list.push({
        id: p.id,
        name: p.name,
        x: p.x,
        z: p.z,
        category: 'Real Estate',
        color: owned ? '#22c55e' : '#eab308',
        description: `${p.district} · ${p.architectureStyle.toUpperCase()} · ₹${p.price.toLocaleString('en-IN')}${owned ? ' (OWNED)' : ''}`,
        badge: owned ? 'OWNED' : 'FOR SALE',
      });
    }

    for (const sec of SECRET_LOCATIONS) {
      const found = discoveredSecrets.has(sec.id) || (megaProgress?.clearanceLevel || 0) >= sec.requiredClearance;
      list.push({
        id: sec.id,
        name: found ? sec.name : `Classified Signal (${sec.securityLevel})`,
        x: sec.x,
        z: sec.z,
        category: 'Secrets',
        color: sec.category === 'alien' ? '#22d3ee' : sec.category === 'moon_fiction' ? '#f59e0b' : '#ef4444',
        description: found
          ? `${sec.securityLevel} Security · Clearance Lv.${sec.requiredClearance} · ${sec.description}`
          : `${sec.securityLevel} Security · Unidentified restricted signal. Travel closer or upgrade Clearance Lv.${sec.requiredClearance} to investigate.`,
        badge: sec.category === 'moon_fiction' ? 'FICTIONAL' : `LV.${sec.requiredClearance}`,
      });
    }
    return list;
  })();

  const filteredItems =
    categoryFilter === 'All'
      ? directoryItems
      : directoryItems.filter((item) => item.category === categoryFilter);

  const baseExtent = mapScope === 'ocean' ? OCEAN_WORLD_LIMIT : WORLD_RADIUS;
  const viewExtent = baseExtent / zoom;

  const resetView = (scope?: 'ocean' | 'mainland') => {
    if (scope) setMapScope(scope);
    setZoom(1);
    setPanX(0);
    setPanZ(0);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const pad = 18;
    const usable = w - pad * 2;
    const toPx = (wx: number, wz: number): [number, number] => [
      pad + ((wx - panX + viewExtent) / (viewExtent * 2)) * usable,
      pad + ((wz - panZ + viewExtent) / (viewExtent * 2)) * usable,
    ];
    const scaleR = (meters: number) => (meters / (viewExtent * 2)) * usable;

    ctx.fillStyle = mapScope === 'ocean' ? '#072235' : '#14110e';
    ctx.fillRect(0, 0, w, h);

    // Navigation Graticule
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

    // Playable Ocean Border
    const [oMinX, oMinZ] = toPx(-OCEAN_WORLD_LIMIT, -OCEAN_WORLD_LIMIT);
    const [oMaxX, oMaxZ] = toPx(OCEAN_WORLD_LIMIT, OCEAN_WORLD_LIMIT);
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(oMinX, oMinZ, oMaxX - oMinX, oMaxZ - oMinZ);
    ctx.restore();

    // 5 Expanded Ocean Regions + Shipping Routes + 13 Islands
    if (showIslands) {
      for (const reg of OCEAN_REGIONS) {
        const [rx, rz] = toPx(reg.centerX, reg.centerZ);
        ctx.fillStyle = `${reg.color}1c`;
        ctx.beginPath();
        ctx.arc(rx, rz, Math.max(24, scaleR(760)), 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold 9.5px system-ui, sans-serif';
        ctx.fillStyle = '#7dd3fc';
        ctx.textAlign = 'center';
        ctx.fillText(reg.shortName.toUpperCase(), rx, rz);
      }

      if (showTransit) {
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.3;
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
      }
    }

    // 10x Expanded Mainland Coastline + Beach Ring
    const [mx, mz] = toPx(0, 0);
    ctx.fillStyle = '#0e5273';
    ctx.beginPath();
    ctx.arc(mx, mz, scaleR(MAINLAND_COAST_END + 42), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4b483';
    ctx.beginPath();
    ctx.arc(mx, mz, scaleR(MAINLAND_COAST_END), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#243c24';
    ctx.beginPath();
    ctx.arc(mx, mz, scaleR(MAINLAND_COAST_START), 0, Math.PI * 2);
    ctx.fill();

    // Draw 19 Mega-District Zones
    if (showDistricts) {
      for (const dist of MEGA_DISTRICTS) {
        const [dx, dz] = toPx(dist.x, dist.z);
        const dr = Math.max(6, scaleR(dist.radius));
        ctx.fillStyle = `${dist.accentColor}26`;
        ctx.beginPath();
        ctx.arc(dx, dz, dr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `${dist.accentColor}75`;
        ctx.lineWidth = 1;
        ctx.stroke();
        if (mapScope === 'mainland' || zoom >= 1.5) {
          const shortLbl = dist.name
            .replace(/\s*&\s*/g, ' ')
            .split(/\s+/)
            .slice(0, 2)
            .join(' ')
            .replace(/-House$/i, '');
          ctx.font = zoom >= 1.8 ? 'bold 8.5px system-ui, sans-serif' : 'bold 7.5px system-ui, sans-serif';
          ctx.fillStyle = '#fef3c7';
          ctx.textAlign = 'center';
          ctx.fillText(shortLbl, dx, dz + 3);
        }
      }
    }

    // Ring Expressways & Elevated Railway
    if (showTransit) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = Math.max(1, zoom * 0.9);
      for (const rr of [650, 1120, 1540]) {
        ctx.beginPath();
        ctx.arc(mx, mz, scaleR(rr), 0, Math.PI * 2);
        ctx.stroke();
      }
      // Elevated Rail Loop (Amber dashed)
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(mx, mz, scaleR(885), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 13 Visitable Islands
    if (showIslands) {
      for (const isl of ISLAND_DEFS) {
        const [ix, iz] = toPx(isl.x, isl.z);
        const outerR = Math.max(7, scaleR(isl.radius + 18));
        const beachR = Math.max(5.5, scaleR(isl.radius));
        const landR = Math.max(4, scaleR(isl.radius * 0.84));
        ctx.fillStyle = '#0e5b7d';
        ctx.beginPath();
        ctx.arc(ix, iz, outerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dfc18d';
        ctx.beginPath();
        ctx.arc(ix, iz, beachR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle =
          isl.theme === 'secret_research'
            ? '#1e293b'
            : (isl.peakHeight || 0) > 20
              ? '#3f5a38'
              : isl.theme === 'metropolis'
                ? '#475569'
                : '#3a6635';
        ctx.beginPath();
        ctx.arc(ix, iz, landR, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold 8.5px system-ui, sans-serif';
        ctx.fillStyle = isl.theme === 'secret_research' ? '#67e8f9' : '#fff6ea';
        ctx.textAlign = 'center';
        ctx.fillText(isl.name.split(' ')[0], ix, iz - outerR - 3);
      }
    }

    // Vindhya Peak, Satpura Lake, Garuda Base, Narmada River & Bridges
    const [vx, vz] = toPx(VINDHYA_PEAK_CENTER.x, VINDHYA_PEAK_CENTER.z);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.58)';
    ctx.beginPath();
    ctx.arc(vx, vz, Math.max(5, scaleR(VINDHYA_PEAK_CENTER.radius)), 0, Math.PI * 2);
    ctx.fill();

    const [lx, lz] = toPx(SATPURA_LAKE_CENTER.x, SATPURA_LAKE_CENTER.z);
    ctx.fillStyle = '#0e7490';
    ctx.beginPath();
    ctx.arc(lx, lz, Math.max(3.5, scaleR(SATPURA_LAKE_CENTER.radius)), 0, Math.PI * 2);
    ctx.fill();

    const [gMinX, gMinZ] = toPx(GARUDA_BASE_BOUNDS.minX, GARUDA_BASE_BOUNDS.minZ);
    const [gMaxX, gMaxZ] = toPx(GARUDA_BASE_BOUNDS.maxX, GARUDA_BASE_BOUNDS.maxZ);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.2;
    ctx.fillRect(gMinX, gMinZ, gMaxX - gMinX, gMaxZ - gMinZ);
    ctx.strokeRect(gMinX, gMinZ, gMaxX - gMinX, gMaxZ - gMinZ);

    const [rMinX, rTopZ] = toPx(RIVER_MIN_X, -MAINLAND_COAST_START);
    const [rMaxX, rBotZ] = toPx(RIVER_MAX_X, MAINLAND_COAST_START);
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(rMinX, rTopZ, Math.max(3, rMaxX - rMinX), rBotZ - rTopZ);

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    for (const bz of RIVER_BRIDGE_ZS) {
      const [bx1, bz1] = toPx(RIVER_MIN_X - 10, bz);
      const [bx2, bz2] = toPx(RIVER_MAX_X + 10, bz);
      ctx.beginPath();
      ctx.moveTo(bx1, bz1);
      ctx.lineTo(bx2, bz2);
      ctx.stroke();
    }

    // Spaceport Ring
    const [spx, spz] = toPx(SPACEPORT_POS.x, SPACEPORT_POS.z);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(spx, spz, 6, 0, Math.PI * 2);
    ctx.stroke();

    // Central Landmarks when zoomed in
    if (mapScope === 'mainland' || zoom >= 2) {
      for (const lm of LANDMARKS) {
        const [bx, bz] = toPx(lm.x, lm.z);
        ctx.fillStyle = '#e7c697';
        ctx.fillRect(bx - 1.5, bz - 1.5, 3, 3);
      }
    }

    // Ports (17)
    if (showTransit) {
      for (const port of PORT_DEFS) {
        const [px, pz] = toPx(port.x, port.z);
        ctx.fillStyle = '#2dd4bf';
        ctx.fillRect(px - 2.2, pz - 2.2, 4.4, 4.4);
      }
    }

    // Real Estate Properties (All 10 Categories)
    if (showProperties) {
      for (const prop of PROPERTY_CATALOG) {
        const [px, pz] = toPx(prop.x, prop.z);
        const owned = ownedProperties.includes(prop.id);
        ctx.fillStyle = owned ? '#22c55e' : '#facc15';
        ctx.beginPath();
        ctx.moveTo(px, pz - 4.5);
        ctx.lineTo(px + 4.5, pz);
        ctx.lineTo(px + 3, pz + 4);
        ctx.lineTo(px - 3, pz + 4);
        ctx.lineTo(px - 4.5, pz);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Secret Government, Alien Research & Fictional Moon Complex Markers (16)
    if (showSecrets) {
      for (const sec of SECRET_LOCATIONS) {
        const [sx, sz] = toPx(sec.x, sec.z);
        const found = discoveredSecrets.has(sec.id);
        ctx.fillStyle =
          sec.category === 'alien' ? '#22d3ee' : sec.category === 'moon_fiction' ? '#f59e0b' : '#ef4444';
        ctx.beginPath();
        ctx.moveTo(sx, sz - 5);
        ctx.lineTo(sx + 5, sz);
        ctx.lineTo(sx, sz + 5);
        ctx.lineTo(sx - 5, sz);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = found ? 1.4 : 0.8;
        ctx.stroke();
      }
    }

    // Selected Target Highlight Ring
    const [selX, selZ] = toPx(selectedItem.x, selectedItem.z);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(selX, selZ, 10, 0, Math.PI * 2);
    ctx.stroke();

    // Active GPS Waypoint
    if (hud.waypoint) {
      const [wx, wz] = toPx(hud.waypoint.x, hud.waypoint.z);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(wx, wz, 8.5, 0, Math.PI * 2);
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
  }, [
    hud.playerX,
    hud.playerZ,
    hud.waypoint,
    selectedItem,
    mapScope,
    zoom,
    panX,
    panZ,
    showDistricts,
    showIslands,
    showProperties,
    showSecrets,
    showTransit,
    ownedProperties,
    megaProgress,
    viewExtent,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      sx: e.clientX,
      sy: e.clientY,
      px: panX,
      pz: panZ,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dxPx = e.clientX - dragRef.current.sx;
    const dyPx = e.clientY - dragRef.current.sy;
    if (Math.hypot(dxPx, dyPx) > 4) dragRef.current.moved = true;
    const metersPerPx = (viewExtent * 2) / rect.width;
    const clampLim = OCEAN_WORLD_LIMIT * 0.92;
    setPanX(Math.max(-clampLim, Math.min(clampLim, dragRef.current.px - dxPx * metersPerPx)));
    setPanZ(Math.max(-clampLim, Math.min(clampLim, dragRef.current.pz - dyPx * metersPerPx)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const pad = 18;
    const usable = canvas.width - pad * 2;

    let closest: MapTargetItem | null = null;
    let bestD = 28;
    for (const item of directoryItems) {
      const rx = pad + ((item.x - panX + viewExtent) / (viewExtent * 2)) * usable;
      const rz = pad + ((item.z - panZ + viewExtent) / (viewExtent * 2)) * usable;
      const d = Math.hypot(cx - rx, cy - rz);
      if (d < bestD) {
        bestD = d;
        closest = item;
      }
    }
    if (closest) setSelectedItem(closest);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1.25 : 0.8;
    setZoom((z) => Math.max(1, Math.min(6, Number((z * delta).toFixed(2)))));
  };

  const travelToTarget = (item: MapTargetItem) => {
    const zOffset = item.category === 'Harbour' || item.category === 'Island' || item.category === 'Secrets' ? 14 : 8;
    onSetWaypoint(item.x, item.z + zOffset, item.name, true);
    onClose();
  };

  return (
    <div
      data-testid="full-map-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[94vh] overflow-y-auto rounded-2xl border-2 border-amber-500/60 bg-[#140f0c] text-stone-100 shadow-2xl p-3.5 sm:p-5 flex flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center text-cyan-300">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-lg font-extrabold tracking-wide text-amber-100">
                INDRAPUR MEGA-STATE ATLAS — 10X MAINLAND &amp; 5X OCEAN ARCHIPELAGO
              </h2>
              <p className="text-[11px] text-stone-400">
                9.2 km × 9.2 km World · 19 Mega-Districts · 13 Islands · 17 Ports · 16 Classified Facilities ·{' '}
                <strong className="text-amber-300">{exploration.percent}% Explored</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex rounded-lg overflow-hidden border border-stone-700 bg-stone-900">
              <button
                type="button"
                data-testid="map-scope-ocean"
                onClick={() => resetView('ocean')}
                className={`px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  mapScope === 'ocean' ? 'bg-cyan-600 text-white' : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                <Waves className="w-3.5 h-3.5" />
                5X Ocean
              </button>
              <button
                type="button"
                data-testid="map-scope-mainland"
                onClick={() => resetView('mainland')}
                className={`px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                  mapScope === 'mainland' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                10X City
              </button>
            </div>
            <button
              type="button"
              data-testid="map-zoom-in"
              onClick={() => setZoom((z) => Math.min(6, Number((z * 1.4).toFixed(2))))}
              className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-200 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="map-zoom-out"
              onClick={() => setZoom((z) => Math.max(1, Number((z / 1.4).toFixed(2))))}
              className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-200 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="map-zoom-reset"
              onClick={() => resetView()}
              className="px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-[11px] font-mono text-stone-200 flex items-center gap-1 cursor-pointer"
              title="Reset Pan & Zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {zoom.toFixed(1)}x
            </button>
            <button
              type="button"
              data-testid="full-map-space-btn"
              onClick={() => {
                onClose();
                onOpenSpaceNav();
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white font-bold text-xs cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
              Space
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close State Map"
              className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Layer Filter Toggles + Discovery Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-stone-400 font-semibold flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" /> Layers:
            </span>
            {[
              { key: 'districts', label: '19 Districts', active: showDistricts, toggle: () => setShowDistricts((v) => !v) },
              { key: 'islands', label: '13 Islands', active: showIslands, toggle: () => setShowIslands((v) => !v) },
              { key: 'properties', label: 'Real Estate', active: showProperties, toggle: () => setShowProperties((v) => !v) },
              { key: 'secrets', label: '16 Secrets', active: showSecrets, toggle: () => setShowSecrets((v) => !v) },
              { key: 'transit', label: 'Rail & Shipping', active: showTransit, toggle: () => setShowTransit((v) => !v) },
            ].map((l) => (
              <button
                key={l.key}
                type="button"
                data-testid={`map-layer-${l.key}`}
                onClick={l.toggle}
                className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                  l.active
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-stone-900 border-stone-700 text-stone-500'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-stone-300 font-mono text-[10px]">
            <span>Districts {exploration.discoveredDistricts}/{exploration.totalDistricts}</span>
            <span>·</span>
            <span className="text-cyan-300">Secrets {exploration.discoveredSecrets}/{exploration.totalSecrets}</span>
            <span>·</span>
            <span className="text-amber-300">Clearance Lv.{megaProgress?.clearanceLevel ?? 0}</span>
          </div>
        </div>

        {/* Main 2-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Interactive Zoomable & Pannable Map Canvas */}
          <div className="lg:col-span-7 flex flex-col gap-2">
            <div className="rounded-xl border border-cyan-500/35 bg-[#071a29] p-1.5">
              <canvas
                ref={canvasRef}
                width={540}
                height={540}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={() => {
                  dragRef.current.active = false;
                }}
                onWheel={handleWheel}
                className="w-full aspect-square rounded-lg cursor-grab active:cursor-grabbing block touch-none"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-stone-400 px-1">
              <span>
                You: ({Math.round(hud.playerX)}, {Math.round(hud.playerZ)}) ·{' '}
                <strong className="text-cyan-300">{hud.currentCityName || hud.district}</strong> ·{' '}
                <span className="text-amber-300">{hud.activePoliceForce || 'Indrapur Police'}</span>
              </span>
              <div className="flex items-center gap-2.5">
                <span className="text-green-400 flex items-center gap-0.5"><Home className="w-3 h-3" /> Owned</span>
                <span className="text-teal-300 flex items-center gap-0.5"><Anchor className="w-3 h-3" /> 17 Ports</span>
                <span className="text-cyan-300 flex items-center gap-0.5"><ShieldAlert className="w-3 h-3" /> Diamonds: Secrets</span>
              </div>
            </div>
          </div>

          {/* Right Panel: Selected Details + Directory */}
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            {/* Selected Action Card */}
            <div className="p-3 rounded-xl bg-stone-900 border border-amber-500/45 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-amber-200 truncate">{selectedItem.name}</span>
                <span
                  className="text-[10px] font-bold uppercase px-2 py-0.5 rounded text-stone-950 shrink-0"
                  style={{ backgroundColor: selectedItem.color }}
                >
                  {selectedItem.badge || selectedItem.category}
                </span>
              </div>
              <p className="text-xs text-stone-300 leading-snug">{selectedItem.description}</p>
              <div className="flex items-center justify-between text-[11px] text-cyan-300 font-semibold">
                <span>Distance: {formatDistance(selectedItem.x - hud.playerX, selectedItem.z - hud.playerZ)}</span>
                <span className="font-mono text-stone-400">
                  ({Math.round(selectedItem.x)}, {Math.round(selectedItem.z)})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  data-testid="full-map-gps-btn"
                  onClick={() => {
                    onSetWaypoint(selectedItem.x, selectedItem.z, selectedItem.name, false);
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
                  onClick={() => travelToTarget(selectedItem)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Fast Travel
                </button>
              </div>
            </div>

            {/* Regional City Governments Strip */}
            <div className="px-2.5 py-2 rounded-xl bg-stone-900/90 border border-stone-800 flex items-center justify-between gap-2 text-[10px]">
              <span className="text-stone-400 font-bold uppercase">6 Municipal Governments:</span>
              <span className="text-amber-300 font-semibold truncate">
                {CITY_GOVERNMENTS.map((c) => c.name.split(' ')[0]).join(' · ')}
              </span>
            </div>

            {/* Category Filters */}
            <div className="flex flex-wrap gap-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  data-testid={`map-cat-${cat.toLowerCase().replace(/\s+/g, '-')}`}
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

            {/* Scrollable Directory */}
            <div className="flex-1 max-h-[280px] overflow-y-auto flex flex-col gap-1.5 pr-1">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    setSelectedItem(item);
                    setPanX(item.x);
                    setPanZ(item.z);
                    if (zoom < 1.8) setZoom(1.8);
                  }}
                  className={`p-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    selectedItem.id === item.id
                      ? 'bg-amber-500/15 border-amber-400'
                      : 'bg-stone-900/80 border-stone-800 hover:border-stone-600'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-xs font-bold text-stone-100 truncate">{item.name}</span>
                      <span className="text-[10px] text-cyan-400 font-mono shrink-0">
                        {formatDistance(item.x - hud.playerX, item.z - hud.playerZ)}
                      </span>
                    </div>
                    <div className="text-[10px] text-stone-400 truncate">{item.description}</div>
                  </div>
                  <button
                    type="button"
                    data-testid={`fast-travel-${item.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      travelToTarget(item);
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
