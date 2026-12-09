import React, { useEffect, useRef, useState } from 'react';
import { Compass, Rocket, Target } from 'lucide-react';
import { ActiveJobState, ActiveMissionState, HudSnapshot } from '../game/types';
import {
  ISLAND_DEFS,
  MAINLAND_COAST_END,
  MAINLAND_COAST_START,
  RIVER_BRIDGE_ZS,
  RIVER_MAX_X,
  RIVER_MIN_X,
  SATPURA_LAKE_CENTER,
  WEAPON_CATALOG,
} from '../game/worldData';
import { formatClock } from '../game/worldLogic';
import { MobileInputState } from '../game/engine';

interface GameHUDProps {
  hud: HudSnapshot;
  cash: number;
  bankBalance: number;
  health: number;
  armor: number;
  helmetDurability: number;
  energy: number;
  activeJob: ActiveJobState | null;
  activeMission: ActiveMissionState | null;
  completedMissionsCount?: number;
  muted: boolean;
  unreadMessages: number;
  toast: string | null;
  onOpenPhone: () => void;
  onOpenMap: () => void;
  onOpenSpaceNav: () => void;
  onOpenMissionHub: () => void;
  onOpenWeaponWheel: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onMobileInput: (patch: Partial<MobileInputState>) => void;
  onJump: () => void;
  onToggleSit: () => void;
  onInteract: () => void;
  onToggleVehicle: () => void;
  onHorn: () => void;
  onRecoverSunkVehicle: () => void;
  onPrimaryAttack: () => void;
  onKick: () => void;
  onBlockChange: (blocking: boolean) => void;
  onDodge: () => void;
  onReload: () => void;
  onInteriorAction?: (
    action: 'sleep' | 'sleep_morning' | 'eat' | 'tv' | 'computer' | 'save' | 'decorate' | 'wardrobe' | 'intel' | 'exit'
  ) => void;
  activeTvChannelLabel?: string | null;
  onUseElevator?: (floor: 1 | 2 | 3) => void;
  onToggleInteriorDoor?: () => void;
  onLaunchRocket?: () => void;
  onToggleMoonWalk?: () => void;
  onReturnToEarth?: () => void;
  onDockBoat?: () => void;
  onEnterShipInterior?: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  cash,
  health,
  armor,
  helmetDurability,
  energy,
  activeJob,
  activeMission,
  completedMissionsCount = 0,
  muted,
  unreadMessages,
  toast,
  onOpenPhone,
  onOpenMap,
  onOpenSpaceNav,
  onOpenMissionHub,
  onOpenWeaponWheel,
  onCycleCamera,
  onToggleMute,
  onPause,
  onMobileInput,
  onJump,
  onToggleSit,
  onInteract,
  onToggleVehicle,
  onHorn,
  onRecoverSunkVehicle,
  onPrimaryAttack,
  onKick,
  onBlockChange,
  onDodge,
  onReload,
  onInteriorAction,
  activeTvChannelLabel,
  onUseElevator,
  onToggleInteriorDoor,
  onLaunchRocket,
  onToggleMoonWalk,
  onReturnToEarth,
  onDockBoat,
  onEnterShipInterior,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [runHeld, setRunHeld] = useState(false);

  // Ensure sprint & hold states never stay stuck if window blurs
  useEffect(() => {
    const clearHeld = () => {
      setRunHeld(false);
      onMobileInput({
        sprint: false,
        accel: false,
        brake: false,
        steer: 0,
        handbrake: false,
        ascend: false,
        descend: false,
        boost: false,
        joyX: 0,
        joyY: 0,
      });
      onBlockChange(false);
    };
    window.addEventListener('blur', clearHeld);
    return () => window.removeEventListener('blur', clearHeld);
  }, [onMobileInput, onBlockChange]);

  // Draw live minimap scaled for the 5x expanded state with Narmada River, 5 Bridges & Satpura Lake
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    if (hud.spacePhase !== 'grounded') {
      ctx.fillStyle = '#050816';
      ctx.fillRect(0, 0, w, h);
      // Simple orbital radar
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      // Earth dot
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(cx, cy - 12, 8, 0, Math.PI * 2);
      ctx.fill();
      // Moon dot
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(cx + 22, cy - 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Station dot
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 24, cy + 12, 6, 6);
      // Player ship indicator
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 3.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const isOffshore = hud.oceanRegionId !== 'mainland' || hud.vehicleCategory === 'boat';
    const scale = isOffshore ? 0.12 : 0.21;
    // Ocean backdrop around Indrapur Pradesh & 9 islands
    ctx.fillStyle = '#0a2e45';
    ctx.fillRect(0, 0, w, h);

    // Mainland island landmass + golden sandy beach ring
    const mx = cx + (0 - hud.playerX) * scale;
    const mz = cy + (0 - hud.playerZ) * scale;
    ctx.fillStyle = '#c8ab77';
    ctx.beginPath();
    ctx.arc(mx, mz, (MAINLAND_COAST_END - 8) * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f1b14';
    ctx.beginPath();
    ctx.arc(mx, mz, MAINLAND_COAST_START * scale, 0, Math.PI * 2);
    ctx.fill();

    // Draw all 9 ocean islands on radar
    for (const isl of ISLAND_DEFS) {
      const ix = cx + (isl.x - hud.playerX) * scale;
      const iz = cy + (isl.z - hud.playerZ) * scale;
      const r = isl.radius * scale;
      if (ix + r < -10 || ix - r > w + 10 || iz + r < -10 || iz - r > h + 10) continue;
      ctx.fillStyle = '#d4b483';
      ctx.beginPath();
      ctx.arc(ix, iz, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d4b2d';
      ctx.beginPath();
      ctx.arc(ix, iz, r * 0.84, 0, Math.PI * 2);
      ctx.fill();
    }

    // Satpura Lake
    const lx = cx + (SATPURA_LAKE_CENTER.x - hud.playerX) * scale;
    const lz = cy + (SATPURA_LAKE_CENTER.z - hud.playerZ) * scale;
    ctx.fillStyle = '#0e7490';
    ctx.beginPath();
    ctx.arc(lx, lz, SATPURA_LAKE_CENTER.radius * scale, 0, Math.PI * 2);
    ctx.fill();

    // Narmada River channel (clipped to mainland)
    const riverLeft = cx + (RIVER_MIN_X - hud.playerX) * scale;
    const riverTop = cy + (-MAINLAND_COAST_START - hud.playerZ) * scale;
    const riverH = MAINLAND_COAST_START * 2 * scale;
    const riverW = (RIVER_MAX_X - RIVER_MIN_X) * scale;
    ctx.fillStyle = '#155e75';
    ctx.fillRect(riverLeft, riverTop, riverW, riverH);

    // Road & 5x State Highway network
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = isOffshore ? 1.4 : 2.5;
    const drawLine = (x1: number, z1: number, x2: number, z2: number) => {
      ctx.beginPath();
      ctx.moveTo(cx + (x1 - hud.playerX) * scale, cy + (z1 - hud.playerZ) * scale);
      ctx.lineTo(cx + (x2 - hud.playerX) * scale, cy + (z2 - hud.playerZ) * scale);
      ctx.stroke();
    };
    drawLine(0, -510, 0, 510);
    drawLine(-510, 0, 510, 0);
    drawLine(-480, -48, 480, -48);
    drawLine(-460, 74, 460, 74);
    drawLine(-52, -380, -52, 380);
    drawLine(66, -380, 66, 380);
    drawLine(-340, -340, 340, -340);
    drawLine(-340, 320, 340, 320);

    // Airport runway strip
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3.2;
    drawLine(196, -162, 196, -42);

    // Highlight all 5 Narmada River Bridges
    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = 3.2;
    for (const bz of RIVER_BRIDGE_ZS) {
      drawLine(RIVER_MIN_X - 4, bz, RIVER_MAX_X + 4, bz);
    }

    // Blips
    for (const b of hud.blips) {
      const bx = cx + (b.x - hud.playerX) * scale;
      const by = cy + (b.z - hud.playerZ) * scale;
      if (bx < -5 || bx > w + 5 || by < -5 || by > h + 5) continue;
      if (b.kind === 'landmark') {
        ctx.fillStyle = '#d4a373';
        ctx.fillRect(bx - 1.5, by - 1.5, 3, 3);
      } else if (b.kind === 'port') {
        ctx.fillStyle = '#2dd4bf';
        ctx.fillRect(bx - 2, by - 2, 4, 4);
      } else if (b.kind === 'boat') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(bx, by - 3);
        ctx.lineTo(bx + 2.5, by + 2.5);
        ctx.lineTo(bx - 2.5, by + 2.5);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === 'island') {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'spaceport') {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(bx, by - 4);
        ctx.lineTo(bx + 4, by);
        ctx.lineTo(bx, by + 4);
        ctx.lineTo(bx - 4, by);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === 'ambulance') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx - 2.5, by - 2.5, 5, 5);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx - 1.5, by - 0.6, 3, 1.2);
        ctx.fillRect(bx - 0.6, by - 1.5, 1.2, 3);
      } else if (b.kind === 'vehicle') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(bx, by, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'aircraft') {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(bx, by - 3.5);
        ctx.lineTo(bx + 3.5, by);
        ctx.lineTo(bx, by + 3.5);
        ctx.lineTo(bx - 3.5, by);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === 'police') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'police_heli') {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(bx, by, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'companion') {
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'hostile') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(bx, by - 3.6);
        ctx.lineTo(bx + 3.2, by + 2.8);
        ctx.lineTo(bx - 3.2, by + 2.8);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === 'secret') {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(bx, by - 3.6);
        ctx.lineTo(bx + 3.6, by);
        ctx.lineTo(bx, by + 3.6);
        ctx.lineTo(bx - 3.6, by);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === 'waypoint') {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player directional arrow
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-hud.playerYaw + Math.PI);
    ctx.fillStyle = '#fff6ea';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud.playerX, hud.playerZ, hud.playerYaw, hud.blips, hud.spacePhase]);

  // Multi-touch Virtual Joystick handlers
  const updateJoystick = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const maxR = rect.width * 0.36;
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate(${kx}px, ${ky}px)`;
    }
    onMobileInput({
      joyX: kx / maxR,
      joyY: -ky / maxR,
    });
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate(0px, 0px)';
    }
    onMobileInput({ joyX: 0, joyY: 0 });
  };

  const weatherSymbol =
    hud.weather === 'clear' ? '☀' : hud.weather === 'rain' ? '🌧' : hud.weather === 'fog' ? '🌫' : '⛈';

  const isAir = hud.vehicleCategory === 'air';
  const isBoat = hud.vehicleCategory === 'boat';
  const isRocket = hud.vehicleCategory === 'rocket';
  const isSpaceFlight = hud.spacePhase === 'space_flight';
  const isSpaceLaunch = hud.spacePhase === 'countdown' || hud.spacePhase === 'launching';
  const isMoonWalk = hud.spacePhase === 'moon_walk';
  const equippedDef = WEAPON_CATALOG.find((w) => w.id === hud.equippedWeapon) || WEAPON_CATALOG[0];

  // Helper for instant pointer-down actions with zero click lag or stuck focus
  const instantTap = (fn: () => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.blur();
      fn();
    },
  });

  return (
    <>
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            boxShadow: `inset 0 0 ${Math.round(55 + hud.damageFlash * 75)}px rgba(220, 38, 38, ${Math.min(0.82, hud.damageFlash * 0.78).toFixed(2)})`,
          }}
        />
      )}
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2 sm:p-4 select-none">
        {/* TOP ROW */}
        <div className="flex items-start justify-between gap-2">
          {/* Top-Left Cluster: Clickable 5x State Minimap + Clock/Cash + Vital Bars */}
          <div className="flex items-start gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="minimap-btn"
              aria-label="Open Full 5x State Map and GPS"
              {...instantTap(onOpenMap)}
              className="hud-panel rounded-lg p-1 overflow-hidden shrink-0 pointer-events-auto cursor-pointer touch-none active:scale-95 transition-transform"
            >
              <canvas
                ref={minimapRef}
                width={96}
                height={96}
                className="w-16 h-16 sm:w-[96px] sm:h-[96px] rounded block"
              />
            </button>

            <div className="flex flex-col gap-1 min-w-0">
              <div className="hud-panel rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5 flex items-center gap-1.5 sm:gap-3 w-fit shrink-0 whitespace-nowrap">
                <div className="shrink-0">
                  <div className="text-[8px] sm:text-[9px] uppercase tracking-wider text-[#d6b68d] leading-none">
                    D{hud.day} · {hud.season ? hud.season.slice(0, 3) : 'sum'} · {weatherSymbol}
                  </div>
                  <div className="font-display font-bold text-xs sm:text-lg leading-tight hud-num text-[#fff6ea]">
                    {formatClock(hud.hour)}
                  </div>
                </div>
                <div className="h-5 w-px bg-[#e8b86d]/25 shrink-0" />
                <div className="shrink-0">
                  <div className="text-[8px] sm:text-[9px] uppercase tracking-wider text-[#d6b68d] leading-none">
                    Cash
                  </div>
                  <div
                    className="font-display font-bold text-xs sm:text-lg leading-tight hud-num text-[#fbbf24]"
                    data-testid="hud-cash"
                  >
                    ₹{Math.round(cash).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* District + HP / AR / ST / EN / O2 */}
              <div className="hud-panel rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5 flex flex-col gap-1 min-w-[126px] sm:min-w-[162px]">
                <div className="flex items-center justify-between text-[10px] text-[#e8d5bd] gap-1">
                  <span className="truncate max-w-[96px] sm:max-w-[130px] font-medium" data-testid="hud-district">
                    {hud.district}
                  </span>
                  {hud.wantedLevel > 0 && (
                    <span className="text-[#ef4444] font-bold tracking-wider shrink-0" data-testid="hud-wanted">
                      {'★'.repeat(hud.wantedLevel)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5" data-testid="hud-health">
                  <span className="text-[9px] uppercase text-[#fca5a5] w-4">HP</span>
                  <div className="flex-1 h-1.5 rounded bg-[#2d1f18] overflow-hidden">
                    <div
                      className="h-full bg-[#ef4444]"
                      style={{ width: `${Math.max(0, Math.min(100, Math.round(health)))}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5" data-testid="hud-armor">
                  <span className="text-[9px] uppercase text-[#7dd3fc] w-4">AR</span>
                  <div className="flex-1 h-1.5 rounded bg-[#142530] overflow-hidden">
                    <div
                      className="h-full bg-[#38bdf8]"
                      style={{ width: `${Math.max(0, Math.min(100, Math.round(armor)))}%` }}
                    />
                  </div>
                  {helmetDurability > 0 && (
                    <span className="text-[8px] font-bold text-[#bae6fd] shrink-0">
                      H{Math.round(helmetDurability)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5" data-testid="hud-stamina">
                  <span className="text-[9px] uppercase text-[#86efac] w-4">ST</span>
                  <div className="flex-1 h-1.5 rounded bg-[#122a1d] overflow-hidden">
                    <div
                      className="h-full bg-[#22c55e]"
                      style={{ width: `${Math.max(0, Math.min(100, Math.round(hud.stamina)))}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] uppercase text-[#fde68a] w-4">EN</span>
                  <div className="flex-1 h-1.5 rounded bg-[#2d1f18] overflow-hidden">
                    <div
                      className="h-full bg-[#f59e0b]"
                      style={{ width: `${Math.max(0, Math.min(100, Math.round(energy)))}%` }}
                    />
                  </div>
                </div>
                {hud.inWater && (
                  <div className="flex items-center gap-1.5" data-testid="hud-oxygen">
                    <span className="text-[9px] uppercase text-[#67e8f9] w-4">O2</span>
                    <div className="flex-1 h-1.5 rounded bg-[#0c2733] overflow-hidden">
                      <div
                        className="h-full bg-[#22d3ee]"
                        style={{ width: `${Math.max(0, Math.min(100, Math.round(hud.oxygen)))}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Top-Right Compact Utility Buttons */}
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <div className="grid grid-cols-4 sm:flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-missions-btn"
                aria-label="Open 200-Mission Command Center"
                {...instantTap(onOpenMissionHub)}
                className="hud-btn relative w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[#f87171] cursor-pointer touch-none active:scale-95"
              >
                <Target className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#7f1d1d] border border-[#fca5a5]/50 text-[8px] font-bold text-white tabular-nums leading-tight">
                  {completedMissionsCount}/210
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Open Smartphone"
                {...instantTap(onOpenPhone)}
                className="hud-btn relative w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[#fbbf24] cursor-pointer touch-none active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
                  <line x1="10" y1="18" x2="14" y2="18" />
                </svg>
                {unreadMessages > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[15px] h-3.5 px-1 rounded-full bg-[#dc2626] text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadMessages}
                  </span>
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-map-btn"
                aria-label="Open 5x State Map"
                {...instantTap(onOpenMap)}
                className="hud-btn w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[#fde68a] cursor-pointer touch-none active:scale-95"
              >
                <Compass className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-space-btn"
                aria-label="Open Space Navigation"
                {...instantTap(onOpenSpaceNav)}
                className="hud-btn w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[#38bdf8] cursor-pointer touch-none active:scale-95"
              >
                <Rocket className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Switch Camera View"
                {...instantTap(onCycleCamera)}
                className="hud-btn w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[#f5e6d3] cursor-pointer touch-none active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 8h3l2-2.5h6L17 8h3a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9.5A1.5 1.5 0 0 1 4 8z" />
                  <circle cx="12" cy="13.5" r="3" />
                </svg>
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
                {...instantTap(onToggleMute)}
                className="hud-btn w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[#f5e6d3] cursor-pointer touch-none active:scale-95"
              >
                {muted ? (
                  <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M11 5L6 9H3v6h3l5 4V5z" />
                    <line x1="22" y1="9" x2="16" y2="15" />
                    <line x1="16" y1="9" x2="22" y2="15" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M11 5L6 9H3v6h3l5 4V5z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                    <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause Menu"
                {...instantTap(onPause)}
                className="hud-btn w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[#f5e6d3] cursor-pointer touch-none active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              </button>
            </div>

            {/* Equipped Weapon & Ammo Chip */}
            {!hud.inVehicle && !isSpaceFlight && !isSpaceLaunch && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-weapon-chip"
                aria-label="Open Weapon Inventory"
                {...instantTap(onOpenWeaponWheel)}
                className="pointer-events-auto hud-panel rounded-lg px-2 py-1 text-right max-w-[155px] sm:max-w-[210px] border-[#e8b86d]/45 hover:border-[#fbbf24] cursor-pointer touch-none active:scale-95"
              >
                <div className="text-[9px] uppercase tracking-wider text-[#fbbf24] font-bold truncate">
                  {equippedDef.name} [Q]
                </div>
                <div className="text-[11px] font-mono font-bold text-[#fff6ea] leading-tight">
                  {hud.isReloading
                    ? 'RELOADING...'
                    : equippedDef.clipSize > 0
                      ? `${hud.ammoInClip} / ${hud.reserveAmmo}`
                      : equippedDef.isSuperweapon
                        ? 'PULSE READY'
                        : hud.comboStep > 0
                          ? `MELEE COMBO x${hud.comboStep + 1}`
                          : 'MELEE'}
                </div>
              </button>
            )}

            {/* Active Mission Chip */}
            {activeMission && (
              <button
                type="button"
                tabIndex={-1}
                {...instantTap(onOpenMissionHub)}
                className="pointer-events-auto hud-panel rounded-lg px-2.5 py-1.5 text-right max-w-[175px] sm:max-w-[250px] border-[#fbbf24]/60 hover:border-[#fbbf24] cursor-pointer touch-none active:scale-95"
                data-testid="hud-mission"
              >
                <div className="flex items-center justify-end gap-1.5 text-[10px] uppercase tracking-wider text-[#fbbf24] font-bold">
                  <span>
                    Mission {activeMission.checkpointIdx + 1}/{activeMission.totalCheckpoints}
                  </span>
                  {hud.activeMissionDistMeters !== undefined && (
                    <span className="px-1 rounded bg-[#2d2119] text-[#fde68a] tabular-nums">
                      {hud.activeMissionDistMeters >= 1000
                        ? `${(hud.activeMissionDistMeters / 1000).toFixed(1)}km`
                        : `${Math.round(hud.activeMissionDistMeters)}m`}
                    </span>
                  )}
                  {activeMission.timeRemainingSec !== null && (
                    <span className="px-1 rounded bg-[#7f1d1d] text-white tabular-nums">
                      {Math.ceil(activeMission.timeRemainingSec)}s
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-medium text-[#fff6ea] truncate">
                  {activeMission.targetLabel}
                </div>
              </button>
            )}

            {/* Active Job Objective Chip */}
            {!activeMission && activeJob && (
              <div className="hud-panel rounded-lg px-2.5 py-1.5 text-right max-w-[175px] sm:max-w-[230px]">
                <div className="text-[10px] uppercase tracking-wider text-[#fbbf24] font-semibold">
                  {activeJob.stage === 'pickup' ? 'Job Pickup' : 'Job Dropoff'} · ₹{activeJob.reward}
                </div>
                <div className="text-xs font-medium text-[#fff6ea] truncate">{activeJob.targetLabel}</div>
              </div>
            )}

            {hud.impairmentTimer > 0 && (
              <div
                className="rounded-lg px-2.5 py-1 border border-amber-400/70 bg-[#451a03] text-[10px] font-display font-bold tracking-wider text-amber-200"
                data-testid="hud-fall-impairment"
              >
                FALL IMPACT ({hud.lastFallHeight}m) · RECOVERING {hud.impairmentTimer.toFixed(1)}s
              </div>
            )}

            {!hud.inVehicle && !hud.insidePropertyId && hud.spacePhase === 'grounded' && (hud.isClimbing || hud.altitudeMeters >= 15) && (
              <div
                className="rounded-lg px-2 py-1 sm:px-2.5 border border-emerald-400/70 bg-[#0d2619] text-[9px] sm:text-[10px] font-display font-bold tracking-wider text-emerald-200 max-w-[148px] sm:max-w-none truncate text-right"
                data-testid="hud-climb-chip"
              >
                {hud.isClimbing ? `CLIMBING · ${hud.altitudeMeters}m · ${hud.terrainSlopeDeg}°` : `MOUNTAIN PEAK · ${hud.altitudeMeters}m`}
              </div>
            )}

            {hud.spacePhase === 'grounded' && !hud.insidePropertyId && (hud.oceanRegionId !== 'mainland' || isBoat) && (
              <div
                className="rounded-lg px-2 py-1 sm:px-2.5 border border-cyan-400/70 bg-[#082436] text-[9px] sm:text-[10px] font-display font-bold tracking-wider text-cyan-200 max-w-[148px] sm:max-w-none truncate text-right"
                data-testid="hud-ocean-chip"
              >
                {(hud.currentIslandName || hud.oceanRegionName).toUpperCase()}
                {hud.waveHeight > 0 ? ` · ${hud.waveHeight.toFixed(1)}m` : ''}
              </div>
            )}

            {hud.inRestrictedZone && (
              <div
                className="rounded-lg px-2.5 py-1 border border-red-400/80 bg-[#7f1d1d] text-[10px] font-display font-bold tracking-wider text-red-100"
                data-testid="hud-restricted-chip"
              >
                RESTRICTED DEFENSE ZONE
              </div>
            )}

            {hud.ambulanceActive && (
              <div
                className="rounded-lg px-2.5 py-1 border border-emerald-400/70 bg-[#052e16] text-[10px] font-display font-bold tracking-wider text-emerald-200"
                data-testid="hud-ambulance-chip"
              >
                EMS AMBULANCE EN ROUTE
              </div>
            )}

            {hud.blackoutActive && (
              <div
                className="rounded-lg px-2.5 py-1 border border-cyan-400/70 bg-[#0b1b26] text-[10px] sm:text-xs font-display font-bold tracking-wider text-cyan-200"
                data-testid="hud-blackout-chip"
              >
                CITY BLACKOUT · {hud.buildingsCollapsed} COLLAPSED
              </div>
            )}

            {hud.nearbySecretName && !hud.insidePropertyId && (
              <div
                className="rounded-lg px-2.5 py-1 border border-cyan-400/70 bg-[#081a24] text-[10px] sm:text-xs font-display font-bold tracking-wider text-cyan-200"
                data-testid="hud-secret-chip"
              >
                CLASSIFIED SITE: {hud.nearbySecretName}
              </div>
            )}

            {hud.policeAlertText && (
              <div
                className={`rounded-lg px-2.5 py-1 border text-[11px] sm:text-xs font-display font-bold tracking-wider text-white ${
                  hud.policeState === 'searching'
                    ? 'bg-[#92400e]/95 border-[#fde68a]/60'
                    : 'bg-[#991b1b]/95 border-[#fca5a5]/60'
                }`}
                data-testid="hud-police-alert"
              >
                {hud.policeAlertText}
                {hud.activePoliceForce ? ` · ${hud.activePoliceForce}` : ''}
              </div>
            )}
          </div>
        </div>

        {/* CENTER TOAST, SPACE LAUNCH TELEMETRY & NARMADA COUNTDOWN */}
        <div className="flex flex-col items-center justify-center gap-2 my-auto">
          {isSpaceLaunch && (
            <div
              className="rounded-xl px-5 py-2.5 bg-[#061325] border-2 border-cyan-400 text-cyan-100 font-display font-black text-sm sm:text-base tracking-wider uppercase shadow-2xl text-center"
              data-testid="hud-space-launch"
            >
              {hud.spacePhase === 'countdown'
                ? 'INDRA-V1 IGNITION SEQUENCE · T-MINUS'
                : `INDRA-V1 ASCENDING · ALT ${hud.spaceAltitudeKm} KM`}
            </div>
          )}
          {hud.narmadaCountdown > 0 && (
            <div
              className="rounded-xl px-4 py-2 bg-[#0b1926] border-2 border-cyan-300 text-cyan-200 font-display font-black text-sm sm:text-base tracking-wider uppercase shadow-2xl text-center"
              data-testid="hud-narmada-countdown"
            >
              NARMADA PULSE DETONATING IN {hud.narmadaCountdown.toFixed(1)}S
            </div>
          )}
          {toast && (
            <div className="hud-panel rounded-lg px-4 py-2 text-xs sm:text-sm font-medium text-[#fff6ea] text-center max-w-sm">
              {toast}
            </div>
          )}
        </div>

        {/* BOTTOM AREA: Interior Elevator / Space Controls + Always-Accessible Movement/Action Controls */}
        <div className="flex flex-col gap-1.5">
          {/* MULTI-FLOOR INTERIOR ELEVATOR & BUILDING BAR */}
          {hud.insidePropertyId && (
            <div
              className="flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto"
              data-testid="interior-floor-bar"
            >
              <div className="hud-panel rounded-lg px-2.5 py-1.5 flex items-center gap-1 text-[10px] sm:text-xs font-bold text-[#fde68a]">
                <span data-testid="interior-floor-indicator">
                  {hud.currentHomeRoom || (hud.onRooftop ? 'ROOFTOP' : `FLOOR ${hud.currentFloor}`)}
                </span>
                {onUseElevator && (
                  <>
                    <span className="text-stone-500 mx-0.5">|</span>
                    {([1, 2, 3] as const).map((fl) => (
                      <button
                        key={fl}
                        type="button"
                        tabIndex={-1}
                        data-testid={`elevator-floor-${fl}`}
                        {...instantTap(() => onUseElevator(fl))}
                        className={`px-2 py-1 rounded text-[10px] font-bold uppercase cursor-pointer touch-none ${
                          hud.currentFloor === fl
                            ? 'bg-amber-500 text-stone-950'
                            : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
                        }`}
                      >
                        {fl === 3 ? 'ROOF' : `${fl}F`}
                      </button>
                    ))}
                  </>
                )}
                {onToggleInteriorDoor && hud.currentFloor === 1 && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="interior-door-btn"
                    {...instantTap(onToggleInteriorDoor)}
                    className="ml-1 px-2 py-1 rounded bg-teal-700 text-white text-[10px] font-bold uppercase cursor-pointer touch-none"
                  >
                    DOOR
                  </button>
                )}
              </div>

              {(hud.insideBuildingType === 'house' || hud.insideBuildingType === 'apartment') && onInteriorAction && (
                <div className="flex flex-wrap items-center justify-center gap-1" data-testid="home-lifestyle-dock">
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="home-action-sleep"
                    {...instantTap(() => onInteriorAction('sleep'))}
                    className="hud-btn px-2 py-1.5 rounded-lg text-[10px] font-semibold text-[#fbbf24] cursor-pointer touch-none"
                  >
                    Sleep 8h
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="home-action-morning"
                    {...instantTap(() => onInteriorAction('sleep_morning'))}
                    className="hud-btn px-2 py-1.5 rounded-lg text-[10px] font-semibold text-[#fde68a] cursor-pointer touch-none"
                  >
                    Morning
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="home-action-cook"
                    {...instantTap(() => onInteriorAction('eat'))}
                    className="hud-btn px-2 py-1.5 rounded-lg text-[10px] font-semibold text-[#f5e6d3] cursor-pointer touch-none"
                  >
                    Cook/Eat
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="home-action-tv"
                    {...instantTap(() => onInteriorAction('tv'))}
                    className="hud-btn px-2 py-1.5 rounded-lg text-[10px] font-semibold text-[#7dd3fc] cursor-pointer touch-none"
                  >
                    {activeTvChannelLabel ? `TV: ${activeTvChannelLabel}` : 'Watch TV'}
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="home-action-computer"
                    {...instantTap(() => onInteriorAction('computer'))}
                    className="hud-btn px-2 py-1.5 rounded-lg text-[10px] font-semibold text-[#c4b5fd] cursor-pointer touch-none"
                  >
                    Computer
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="home-action-decorate"
                    {...instantTap(() => onInteriorAction('decorate'))}
                    className="hud-btn px-2 py-1.5 rounded-lg text-[10px] font-semibold text-[#f5e6d3] cursor-pointer touch-none"
                  >
                    Decor
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="home-action-wardrobe"
                    {...instantTap(() => onInteriorAction('wardrobe'))}
                    className="hud-btn px-2 py-1.5 rounded-lg text-[10px] font-semibold text-[#f5e6d3] cursor-pointer touch-none"
                  >
                    Wardrobe
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="home-action-save"
                    {...instantTap(() => onInteriorAction('save'))}
                    className="hud-btn px-2 py-1.5 rounded-lg text-[10px] font-semibold text-[#86efac] cursor-pointer touch-none"
                  >
                    Save
                  </button>
                </div>
              )}

              {(hud.insideBuildingType === 'secret_lab' ||
                hud.insideBuildingType === 'alien_chamber' ||
                hud.insideBuildingType === 'moon_archive') &&
                onInteriorAction && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="secret-lab-intel-btn"
                    {...instantTap(() => onInteriorAction('intel'))}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white text-[10px] sm:text-xs font-bold uppercase tracking-wider cursor-pointer touch-none"
                  >
                    Access Classified Archive
                  </button>
                )}

              {onInteriorAction && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="interior-exit-btn"
                  {...instantTap(() => onInteriorAction('exit'))}
                  className="px-3 py-1.5 rounded-lg bg-[#d97706] text-[#140d08] text-[10px] sm:text-xs font-bold uppercase tracking-wider cursor-pointer touch-none"
                >
                  {hud.spaceLocation === 'indra_station' ? 'Undock to Orbit' : 'Exit Building'}
                </button>
              )}
            </div>
          )}

          {/* MOONWALK OR SPACEPORT QUICK BAR */}
          {(isMoonWalk || (hud.nearSpacecraft && hud.spacePhase === 'grounded')) && !hud.insidePropertyId && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto">
              {hud.spacePhase === 'grounded' && onLaunchRocket && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-launch-rocket-btn"
                  {...instantTap(onLaunchRocket)}
                  className="px-3.5 py-2 rounded-lg bg-cyan-500 border border-cyan-200 text-stone-950 font-display font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer touch-none active:scale-95"
                >
                  Board & Launch Indra-V1
                </button>
              )}
              {isMoonWalk && onToggleMoonWalk && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-board-shuttle-btn"
                  {...instantTap(onToggleMoonWalk)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 border border-cyan-300 text-white font-display font-bold text-xs uppercase cursor-pointer touch-none"
                >
                  Board Indra-V1 Shuttle
                </button>
              )}
              {isMoonWalk && onReturnToEarth && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-return-earth-btn"
                  {...instantTap(onReturnToEarth)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-stone-950 font-display font-bold text-xs uppercase cursor-pointer touch-none"
                >
                  Return to Earth
                </button>
              )}
            </div>
          )}

          {/* MAIN BOTTOM ROW: Left Joystick/Steer | Right Context & Action Controls */}
          <div className="flex items-end justify-between gap-2 pb-0.5">
            {/* LEFT SIDE CONTROLS */}
            <div className="pointer-events-auto shrink-0">
              {hud.inVehicle ? (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Steer Left"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      onMobileInput({ steer: 1 });
                    }}
                    onPointerUp={() => onMobileInput({ steer: 0 })}
                    onPointerLeave={() => onMobileInput({ steer: 0 })}
                    onPointerCancel={() => onMobileInput({ steer: 0 })}
                    className="hud-btn w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center text-[#fff6ea] font-display font-bold text-lg sm:text-xl cursor-pointer touch-none active:scale-95"
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Steer Right"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      onMobileInput({ steer: -1 });
                    }}
                    onPointerUp={() => onMobileInput({ steer: 0 })}
                    onPointerLeave={() => onMobileInput({ steer: 0 })}
                    onPointerCancel={() => onMobileInput({ steer: 0 })}
                    className="hud-btn w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center text-[#fff6ea] font-display font-bold text-lg sm:text-xl cursor-pointer touch-none active:scale-95"
                  >
                    ▶
                  </button>
                </div>
              ) : (
                <div
                  ref={joyBaseRef}
                  role="application"
                  aria-label="Virtual Movement Joystick"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    joyPointerId.current = e.pointerId;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    updateJoystick(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (joyPointerId.current === e.pointerId) {
                      updateJoystick(e.clientX, e.clientY);
                    }
                  }}
                  onPointerUp={(e) => {
                    if (joyPointerId.current === e.pointerId) resetJoystick();
                  }}
                  onPointerCancel={resetJoystick}
                  className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border border-[#e8b86d]/45 bg-[#18110d]/70 flex items-center justify-center touch-none cursor-grab"
                >
                  <div className="w-10 h-10 rounded-full border border-[#e8b86d]/25" />
                  <div
                    ref={joyKnobRef}
                    className="absolute w-11 h-11 rounded-full bg-[#d97706]/90 border-2 border-[#fde68a]/80 shadow-md pointer-events-none"
                  />
                </div>
              )}
            </div>

            {/* RIGHT SIDE CONTROLS */}
            <div className="flex flex-col items-end gap-1.5 pointer-events-auto min-w-0">
              {isSpaceFlight ? (
                <div className="flex flex-col items-end gap-1.5" data-testid="hud-space-controls">
                  <div className="hud-panel rounded-lg px-2.5 py-1.5 flex flex-col gap-1 items-end border-cyan-400/50">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[10px] uppercase font-bold text-cyan-300">INDRA-V1 ZERO-G</span>
                      <span className="font-display font-bold text-sm text-amber-300 hud-num">
                        ALT {hud.spaceAltitudeKm.toLocaleString('en-IN')} KM
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-stone-200">
                      <span>FUEL {hud.spaceFuel}%</span>
                      <span>SOLAR {hud.spaceEnergy}%</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <button
                      type="button"
                      tabIndex={-1}
                      {...instantTap(onOpenSpaceNav)}
                      className="px-2.5 h-9 rounded-lg bg-cyan-600 border border-cyan-300 text-[10px] font-bold uppercase text-white cursor-pointer touch-none"
                    >
                      Space Map
                    </button>
                    {onToggleMoonWalk && (
                      <button
                        type="button"
                        tabIndex={-1}
                        {...instantTap(onToggleMoonWalk)}
                        className="hud-btn px-2.5 h-9 rounded-lg text-[10px] font-bold uppercase text-stone-100 cursor-pointer touch-none"
                      >
                        Moonwalk
                      </button>
                    )}
                    {onReturnToEarth && (
                      <button
                        type="button"
                        tabIndex={-1}
                        {...instantTap(onReturnToEarth)}
                        className="px-2.5 h-9 rounded-lg bg-amber-500 text-stone-950 text-[10px] font-bold uppercase cursor-pointer touch-none"
                      >
                        Earth
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      tabIndex={-1}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        onMobileInput({ descend: true });
                      }}
                      onPointerUp={() => onMobileInput({ descend: false })}
                      onPointerLeave={() => onMobileInput({ descend: false })}
                      onPointerCancel={() => onMobileInput({ descend: false })}
                      className="hud-btn w-11 h-11 rounded-xl text-[10px] font-bold uppercase text-cyan-200 cursor-pointer touch-none"
                    >
                      DN
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        onMobileInput({ ascend: true });
                      }}
                      onPointerUp={() => onMobileInput({ ascend: false })}
                      onPointerLeave={() => onMobileInput({ ascend: false })}
                      onPointerCancel={() => onMobileInput({ ascend: false })}
                      className="hud-btn w-11 h-11 rounded-xl text-[10px] font-bold uppercase text-cyan-200 cursor-pointer touch-none"
                    >
                      UP
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        onMobileInput({ boost: true, accel: true });
                      }}
                      onPointerUp={() => onMobileInput({ boost: false, accel: false })}
                      onPointerLeave={() => onMobileInput({ boost: false, accel: false })}
                      onPointerCancel={() => onMobileInput({ boost: false, accel: false })}
                      className="w-14 h-12 rounded-xl bg-cyan-500 border-2 border-cyan-200 text-[10px] font-display font-black uppercase text-stone-950 cursor-pointer touch-none"
                    >
                      THRUST
                    </button>
                  </div>
                </div>
              ) : hud.inVehicle ? (
                <div className="flex flex-col items-end gap-1.5">
                  {/* Speed / Altitude / Vehicle Health Telemetry */}
                  <div className="hud-panel rounded-lg px-2.5 py-1 flex flex-col gap-1 items-end">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#d6b68d] truncate max-w-[100px] sm:max-w-[150px]">
                        {hud.vehicleName}
                      </span>
                      <span
                        className="font-display font-bold text-base sm:text-xl hud-num text-[#fbbf24]"
                        data-testid="hud-speed"
                      >
                        {hud.speedKmh}
                      </span>
                      <span className="text-[9px] text-[#e8d5bd]">KM/H</span>
                      {isAir && (
                        <span
                          className="text-[10px] font-display font-bold text-[#38bdf8] hud-num ml-1"
                          data-testid="hud-altitude"
                        >
                          ALT {hud.altitudeMeters}m
                        </span>
                      )}
                    </div>
                    <div className="w-full flex items-center gap-1.5">
                      <span className="text-[8px] uppercase text-[#d6b68d]">HP</span>
                      <div className="flex-1 min-w-[70px] h-1 rounded bg-[#2d1f18] overflow-hidden">
                        <div
                          className={`h-full ${hud.vehicleHealth > 40 ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`}
                          style={{ width: `${Math.max(0, Math.min(100, Math.round(hud.vehicleHealth)))}%` }}
                        />
                      </div>
                      {hud.vehicleSubmerged > 0.1 && (
                        <span className="text-[9px] font-bold text-[#38bdf8] uppercase">
                          FLOOD {Math.round(hud.vehicleSubmerged * 100)}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Secondary Vehicle Actions */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Exit Vehicle"
                      {...instantTap(onToggleVehicle)}
                      className="hud-btn px-2 sm:px-2.5 h-8 sm:h-9 rounded-lg text-[10px] sm:text-[11px] font-semibold uppercase text-[#fca5a5] cursor-pointer touch-none active:scale-95"
                    >
                      Exit [F]
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Honk Horn"
                      {...instantTap(onHorn)}
                      className="hud-btn px-2 sm:px-2.5 h-8 sm:h-9 rounded-lg text-[10px] sm:text-[11px] font-bold text-[#fbbf24] cursor-pointer touch-none active:scale-95"
                    >
                      Horn
                    </button>
                    {isAir ? (
                      <>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Descend Aircraft"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            onMobileInput({ descend: true });
                          }}
                          onPointerUp={() => onMobileInput({ descend: false })}
                          onPointerLeave={() => onMobileInput({ descend: false })}
                          onPointerCancel={() => onMobileInput({ descend: false })}
                          className="hud-btn px-2.5 h-8 sm:h-9 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase text-[#bae6fd] cursor-pointer touch-none"
                        >
                          DN
                        </button>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Ascend Aircraft"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            onMobileInput({ ascend: true });
                          }}
                          onPointerUp={() => onMobileInput({ ascend: false })}
                          onPointerLeave={() => onMobileInput({ ascend: false })}
                          onPointerCancel={() => onMobileInput({ ascend: false })}
                          className="px-2.5 h-8 sm:h-9 rounded-lg bg-[#0284c7] border border-[#7dd3fc] text-[10px] sm:text-[11px] font-bold uppercase text-white cursor-pointer touch-none"
                        >
                          UP
                        </button>
                      </>
                    ) : isBoat ? (
                      <>
                        {hud.nearPortId && onDockBoat && (
                          <button
                            type="button"
                            tabIndex={-1}
                            data-testid="hud-dock-boat-btn"
                            {...instantTap(onDockBoat)}
                            className="px-2.5 h-8 sm:h-9 rounded-lg bg-[#0d9488] border border-[#5eead4] text-[10px] sm:text-[11px] font-bold uppercase text-white cursor-pointer touch-none active:scale-95"
                          >
                            DOCK
                          </button>
                        )}
                        {hud.canEnterShipInterior && onEnterShipInterior && (
                          <button
                            type="button"
                            tabIndex={-1}
                            data-testid="hud-ship-interior-btn"
                            {...instantTap(onEnterShipInterior)}
                            className="px-2.5 h-8 sm:h-9 rounded-lg bg-[#0284c7] border border-[#7dd3fc] text-[10px] sm:text-[11px] font-bold uppercase text-white cursor-pointer touch-none active:scale-95"
                          >
                            SHIP DECK
                          </button>
                        )}
                      </>
                    ) : isRocket ? (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label="Rocket Boost"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          onMobileInput({ boost: true });
                        }}
                        onPointerUp={() => onMobileInput({ boost: false })}
                        onPointerLeave={() => onMobileInput({ boost: false })}
                        onPointerCancel={() => onMobileInput({ boost: false })}
                        className="px-2.5 h-8 sm:h-9 rounded-lg bg-[#0891b2] border border-[#67e8f9] text-[10px] sm:text-[11px] font-bold uppercase text-white cursor-pointer touch-none"
                      >
                        BOOST
                      </button>
                    ) : (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label="Handbrake"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          onMobileInput({ handbrake: true });
                        }}
                        onPointerUp={() => onMobileInput({ handbrake: false })}
                        onPointerLeave={() => onMobileInput({ handbrake: false })}
                        onPointerCancel={() => onMobileInput({ handbrake: false })}
                        className="hud-btn px-2.5 h-8 sm:h-9 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase text-[#e8d5bd] cursor-pointer touch-none"
                      >
                        HB
                      </button>
                    )}
                  </div>

                  {/* Gas / Sail & Reverse Pedals */}
                  <div className="flex items-end gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Brake or Reverse"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        onMobileInput({ brake: true });
                      }}
                      onPointerUp={() => onMobileInput({ brake: false })}
                      onPointerLeave={() => onMobileInput({ brake: false })}
                      onPointerCancel={() => onMobileInput({ brake: false })}
                      className="hud-btn w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#7f1d1d]/90 border-[#fca5a5]/50 text-[11px] sm:text-xs font-display font-bold uppercase text-white cursor-pointer touch-none active:scale-95"
                    >
                      REV
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Accelerate"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        onMobileInput({ accel: true });
                      }}
                      onPointerUp={() => onMobileInput({ accel: false })}
                      onPointerLeave={() => onMobileInput({ accel: false })}
                      onPointerCancel={() => onMobileInput({ accel: false })}
                      className="w-14 h-12 sm:w-16 sm:h-16 rounded-xl bg-[#d97706] border-2 border-[#fde68a]/80 text-[11px] sm:text-xs font-display font-bold uppercase text-[#140d08] shadow-lg cursor-pointer touch-none active:scale-95"
                    >
                      {isAir ? 'FLY' : isBoat ? 'SAIL' : 'GAS'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Contextual Interact / Enter Vehicle / Recover Sunk Vehicle */}
                  <div className="flex flex-wrap justify-end gap-1.5 max-w-[230px] sm:max-w-none">
                    {hud.sunkVehicleId && (
                      <button
                        type="button"
                        tabIndex={-1}
                        {...instantTap(onRecoverSunkVehicle)}
                        className="px-3 py-1.5 rounded-lg bg-[#0369a1] border border-[#7dd3fc]/60 text-white font-display font-bold text-[11px] uppercase tracking-wide shadow-md cursor-pointer touch-none active:scale-95"
                      >
                        Recover Sunk Vehicle
                      </button>
                    )}
                    {hud.nearbyVehicle && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="hud-vehicle-btn"
                        {...instantTap(onToggleVehicle)}
                        className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#d97706] text-[#140d08] font-display font-bold text-[11px] sm:text-xs uppercase tracking-wide shadow-md cursor-pointer touch-none active:scale-95"
                      >
                        {hud.nearbyVehicle.label} [F]
                      </button>
                    )}
                    {hud.nearbyInteract && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="hud-interact-btn"
                        {...instantTap(onInteract)}
                        className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#0f766e] border border-[#5eead4]/50 text-white font-display font-semibold text-[11px] sm:text-xs uppercase tracking-wide shadow-md cursor-pointer touch-none active:scale-95"
                      >
                        {hud.nearbyInteract.label} [E]
                      </button>
                    )}
                  </div>

                  {/* On-Foot OR Swimming Action Buttons */}
                  {hud.inWater ? (
                    <div className="flex items-center gap-1.5 sm:gap-2" data-testid="hud-swim-controls">
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label="Dive Underwater"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          onMobileInput({ descend: true });
                        }}
                        onPointerUp={() => onMobileInput({ descend: false })}
                        onPointerLeave={() => onMobileInput({ descend: false })}
                        onPointerCancel={() => onMobileInput({ descend: false })}
                        className="hud-btn w-12 h-12 rounded-xl bg-[#0e7490]/90 border-[#67e8f9]/60 text-[10px] font-bold uppercase text-white cursor-pointer touch-none"
                      >
                        Dive
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label="Surface Swim"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          onMobileInput({ ascend: true });
                        }}
                        onPointerUp={() => onMobileInput({ ascend: false })}
                        onPointerLeave={() => onMobileInput({ ascend: false })}
                        onPointerCancel={() => onMobileInput({ ascend: false })}
                        className="w-14 h-14 rounded-xl bg-[#0284c7] border-2 border-[#bae6fd] text-[10px] font-display font-bold uppercase text-white shadow-lg cursor-pointer touch-none"
                      >
                        Surface
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-end gap-1.5 max-w-[244px] sm:max-w-none">
                      {/* Instant PointerDown Combat & Weapon Controls */}
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Primary Attack or Fire"
                          data-testid="hud-attack-btn"
                          {...instantTap(onPrimaryAttack)}
                          className="px-2.5 h-8 sm:h-9 rounded-lg bg-[#dc2626] border border-[#fca5a5]/70 text-[10px] sm:text-[11px] font-display font-black uppercase text-white shadow cursor-pointer touch-none active:scale-90 transition-transform"
                        >
                          {equippedDef.clipSize > 0 ? 'FIRE' : 'ATK'}
                        </button>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Street Kick"
                          data-testid="hud-kick-btn"
                          {...instantTap(onKick)}
                          className="hud-btn px-2 h-8 sm:h-9 rounded-lg text-[10px] font-bold uppercase text-[#fde68a] cursor-pointer touch-none active:scale-90 transition-transform"
                        >
                          KICK
                        </button>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Hold to Block"
                          data-testid="hud-block-btn"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onBlockChange(true);
                          }}
                          onPointerUp={() => onBlockChange(false)}
                          onPointerLeave={() => onBlockChange(false)}
                          onPointerCancel={() => onBlockChange(false)}
                          className={`px-2 h-8 sm:h-9 rounded-lg text-[10px] font-bold uppercase border cursor-pointer touch-none active:scale-95 transition-transform ${
                            hud.isBlocking
                              ? 'bg-[#0284c7] border-[#7dd3fc] text-white'
                              : 'hud-btn text-[#bae6fd]'
                          }`}
                        >
                          BLK
                        </button>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Dodge Roll"
                          data-testid="hud-dodge-btn"
                          {...instantTap(onDodge)}
                          className={`px-2 h-8 sm:h-9 rounded-lg text-[10px] font-bold uppercase border cursor-pointer touch-none active:scale-90 transition-transform ${
                            hud.isDodging
                              ? 'bg-[#d97706] border-[#fde68a] text-[#140d08]'
                              : 'hud-btn text-[#e8d5bd]'
                          }`}
                        >
                          DDG
                        </button>
                        {equippedDef.clipSize > 0 && (
                          <button
                            type="button"
                            tabIndex={-1}
                            aria-label="Reload Weapon"
                            data-testid="hud-reload-btn"
                            {...instantTap(onReload)}
                            className="hud-btn px-2 h-8 sm:h-9 rounded-lg text-[10px] font-bold uppercase text-[#86efac] cursor-pointer touch-none active:scale-90 transition-transform"
                          >
                            RLD
                          </button>
                        )}
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Open Weapon Inventory"
                          data-testid="hud-weap-btn"
                          {...instantTap(onOpenWeaponWheel)}
                          className="hud-btn px-2 h-8 sm:h-9 rounded-lg text-[10px] font-bold uppercase text-[#fbbf24] cursor-pointer touch-none active:scale-90 transition-transform"
                        >
                          WEAP
                        </button>
                      </div>

                      {/* Movement Actions — Continuous Hold-to-Sprint RUN + Instant SIT & JUMP */}
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Sit or Stand"
                          data-testid="hud-sit-btn"
                          {...instantTap(onToggleSit)}
                          className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl text-[10px] sm:text-[11px] font-semibold uppercase border cursor-pointer touch-none active:scale-90 transition-transform ${
                            hud.isSitting
                              ? 'bg-amber-600 border-amber-300 text-stone-950 font-bold'
                              : 'hud-btn text-[#e8d5bd]'
                          }`}
                        >
                          {hud.isSitting ? 'Stand' : 'Sit'}
                        </button>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Hold to Sprint"
                          data-testid="hud-run-btn"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setRunHeld(true);
                            onMobileInput({ sprint: true });
                          }}
                          onPointerUp={() => {
                            setRunHeld(false);
                            onMobileInput({ sprint: false });
                          }}
                          onPointerLeave={() => {
                            setRunHeld(false);
                            onMobileInput({ sprint: false });
                          }}
                          onPointerCancel={() => {
                            setRunHeld(false);
                            onMobileInput({ sprint: false });
                          }}
                          className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase border cursor-pointer touch-none active:scale-95 transition-transform ${
                            runHeld
                              ? 'bg-amber-500 border-amber-200 text-stone-950'
                              : 'hud-btn text-[#fbbf24]'
                          }`}
                        >
                          Run
                        </button>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Jump"
                          data-testid="hud-jump-btn"
                          {...instantTap(onJump)}
                          className="w-11 h-10 sm:w-14 sm:h-14 rounded-xl bg-[#d97706] border-2 border-[#fde68a]/75 text-[10px] sm:text-xs font-display font-bold uppercase text-[#140d08] shadow-lg cursor-pointer touch-none active:scale-90 transition-transform"
                        >
                          Jump
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
