import React, { useEffect, useRef } from 'react';
import { ActiveJobState, ActiveMissionState, HudSnapshot } from '../game/types';
import { RIVER_BRIDGE_ZS, RIVER_MAX_X, RIVER_MIN_X } from '../game/worldData';
import { formatClock } from '../game/worldLogic';
import { MobileInputState } from '../game/engine';

interface GameHUDProps {
  hud: HudSnapshot;
  cash: number;
  bankBalance: number;
  health: number;
  energy: number;
  activeJob: ActiveJobState | null;
  activeMission: ActiveMissionState | null;
  muted: boolean;
  unreadMessages: number;
  toast: string | null;
  onOpenPhone: () => void;
  onOpenMap: () => void;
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
  onInteriorAction?: (action: 'sleep' | 'eat' | 'decorate' | 'wardrobe' | 'exit') => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  cash,
  health,
  energy,
  activeJob,
  activeMission,
  muted,
  unreadMessages,
  toast,
  onOpenPhone,
  onOpenMap,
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
  onInteriorAction,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const sprintActiveRef = useRef(false);

  // Draw live minimap scaled for the 2x expanded map with Narmada River & 3 Bridges
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.27;

    ctx.fillStyle = '#1b1510';
    ctx.fillRect(0, 0, w, h);

    // Narmada River channel (x: RIVER_MIN_X..RIVER_MAX_X)
    const riverLeft = cx + (RIVER_MIN_X - hud.playerX) * scale;
    const riverW = (RIVER_MAX_X - RIVER_MIN_X) * scale;
    ctx.fillStyle = '#155e75';
    ctx.fillRect(riverLeft, 0, riverW, h);

    // Road network across all expanded districts
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 3;
    const drawLine = (x1: number, z1: number, x2: number, z2: number) => {
      ctx.beginPath();
      ctx.moveTo(cx + (x1 - hud.playerX) * scale, cy + (z1 - hud.playerZ) * scale);
      ctx.lineTo(cx + (x2 - hud.playerX) * scale, cy + (z2 - hud.playerZ) * scale);
      ctx.stroke();
    };
    // Core + Ring + Outer Arterials
    drawLine(0, -180, 0, 170);
    drawLine(-200, 0, 195, 0);
    drawLine(-195, -48, 210, -48);
    drawLine(-185, 74, 200, 74);
    drawLine(-52, -165, -52, 165);
    drawLine(66, -150, 66, 150);
    drawLine(-112, -120, -112, 130);
    drawLine(144, -145, 144, 150);
    drawLine(-112, -118, 144, -118);

    // Airport runway strip
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    drawLine(196, -162, 196, -42);

    // Highlight the 3 Narmada River Bridges
    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = 4;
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
  }, [hud.playerX, hud.playerZ, hud.playerYaw, hud.blips]);

  // Virtual Joystick handlers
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
  const isRocket = hud.vehicleCategory === 'rocket';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4">
      {/* TOP ROW */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Cluster: Minimap + Clock/Cash + Vital Bars */}
        <div className="flex items-start gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open City Map and GPS"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMap();
            }}
            className="hud-panel rounded-lg p-1 overflow-hidden shrink-0 pointer-events-auto cursor-pointer"
          >
            <canvas
              ref={minimapRef}
              width={96}
              height={96}
              className="w-16 h-16 sm:w-[96px] sm:h-[96px] rounded block"
            />
          </button>

          <div className="flex flex-col gap-1 min-w-0">
            <div className="hud-panel rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5 flex items-center gap-2 sm:gap-3">
              <div>
                <div className="text-[8px] sm:text-[9px] uppercase tracking-wider text-[#d6b68d] leading-none">
                  D{hud.day} · {weatherSymbol}
                </div>
                <div className="font-display font-bold text-sm sm:text-lg leading-tight hud-num text-[#fff6ea]">
                  {formatClock(hud.hour)}
                </div>
              </div>
              <div className="h-5 w-px bg-[#e8b86d]/25" />
              <div>
                <div className="text-[8px] sm:text-[9px] uppercase tracking-wider text-[#d6b68d] leading-none">
                  Cash
                </div>
                <div
                  className="font-display font-bold text-sm sm:text-lg leading-tight hud-num text-[#fbbf24]"
                  data-testid="hud-cash"
                >
                  ₹{Math.round(cash).toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* District + HP / Energy / O2 */}
            <div className="hud-panel rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5 flex flex-col gap-1 min-w-[124px] sm:min-w-[152px]">
              <div className="flex items-center justify-between text-[10px] text-[#e8d5bd] gap-1">
                <span className="truncate max-w-[92px] sm:max-w-[120px] font-medium" data-testid="hud-district">
                  {hud.district}
                </span>
                {hud.wantedLevel > 0 && (
                  <span className="text-[#ef4444] font-bold tracking-wider shrink-0" data-testid="hud-wanted">
                    {'★'.repeat(hud.wantedLevel)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] uppercase text-[#fca5a5] w-4">HP</span>
                <div className="flex-1 h-1.5 rounded bg-[#2d1f18] overflow-hidden">
                  <div
                    className="h-full bg-[#ef4444]"
                    style={{ width: `${Math.max(0, Math.min(100, Math.round(health)))}%` }}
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
          <div className="grid grid-cols-2 sm:flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Open Smartphone"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPhone();
              }}
              className="hud-btn relative w-9 h-9 sm:w-11 sm:h-11 rounded-lg flex items-center justify-center text-[#fbbf24] cursor-pointer"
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
              aria-label="Switch Camera View"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              className="hud-btn w-9 h-9 sm:w-11 sm:h-11 rounded-lg flex items-center justify-center text-[#f5e6d3] cursor-pointer"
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
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="hud-btn w-9 h-9 sm:w-11 sm:h-11 rounded-lg flex items-center justify-center text-[#f5e6d3] cursor-pointer"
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
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="hud-btn w-9 h-9 sm:w-11 sm:h-11 rounded-lg flex items-center justify-center text-[#f5e6d3] cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>

          {/* Active Mission Chip */}
          {activeMission && (
            <div
              className="hud-panel rounded-lg px-2.5 py-1.5 text-right max-w-[205px] sm:max-w-[240px] border-[#fbbf24]/60"
              data-testid="hud-mission"
            >
              <div className="flex items-center justify-end gap-1.5 text-[10px] uppercase tracking-wider text-[#fbbf24] font-bold">
                <span>
                  Mission {activeMission.checkpointIdx + 1}/{activeMission.totalCheckpoints}
                </span>
                {activeMission.timeRemainingSec !== null && (
                  <span className="px-1 rounded bg-[#7f1d1d] text-white tabular-nums">
                    {Math.ceil(activeMission.timeRemainingSec)}s
                  </span>
                )}
              </div>
              <div className="text-[11px] font-medium text-[#fff6ea] truncate">
                {activeMission.targetLabel}
              </div>
            </div>
          )}

          {/* Active Job Objective Chip */}
          {!activeMission && activeJob && (
            <div className="hud-panel rounded-lg px-2.5 py-1.5 text-right max-w-[200px] sm:max-w-[230px]">
              <div className="text-[10px] uppercase tracking-wider text-[#fbbf24] font-semibold">
                {activeJob.stage === 'pickup' ? 'Job Pickup' : 'Job Dropoff'} · ₹{activeJob.reward}
              </div>
              <div className="text-xs font-medium text-[#fff6ea] truncate">{activeJob.targetLabel}</div>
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
            </div>
          )}
        </div>
      </div>

      {/* CENTER TOAST */}
      <div className="flex flex-col items-center justify-center gap-2 my-auto">
        {toast && (
          <div className="hud-panel rounded-lg px-4 py-2 text-xs sm:text-sm font-medium text-[#fff6ea] text-center max-w-sm">
            {toast}
          </div>
        )}
      </div>

      {/* HOME INTERIOR ACTION BAR */}
      {hud.insidePropertyId && onInteriorAction ? (
        <div className="flex flex-wrap items-center justify-center gap-2 pb-1 pointer-events-auto">
          <button
            type="button"
            onClick={() => onInteriorAction('sleep')}
            className="hud-btn px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#fbbf24] cursor-pointer"
          >
            Sleep 8h & Save
          </button>
          <button
            type="button"
            onClick={() => onInteriorAction('eat')}
            className="hud-btn px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#f5e6d3] cursor-pointer"
          >
            Eat Homemade Meal
          </button>
          <button
            type="button"
            onClick={() => onInteriorAction('decorate')}
            className="hud-btn px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#f5e6d3] cursor-pointer"
          >
            Decorate Furniture
          </button>
          <button
            type="button"
            onClick={() => onInteriorAction('wardrobe')}
            className="hud-btn px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#f5e6d3] cursor-pointer"
          >
            Change Clothes
          </button>
          <button
            type="button"
            onClick={() => onInteriorAction('exit')}
            className="px-4 py-2.5 rounded-lg bg-[#d97706] text-[#140d08] text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Exit to Street
          </button>
        </div>
      ) : (
        /* BOTTOM ROW: Left Joystick/Steer | Right Context & Action Controls */
        <div className="flex items-end justify-between gap-2 pb-1">
          {/* LEFT SIDE CONTROLS */}
          <div className="pointer-events-auto shrink-0">
            {hud.inVehicle ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Steer Left"
                  onPointerDown={() => onMobileInput({ steer: 1 })}
                  onPointerUp={() => onMobileInput({ steer: 0 })}
                  onPointerLeave={() => onMobileInput({ steer: 0 })}
                  onPointerCancel={() => onMobileInput({ steer: 0 })}
                  className="hud-btn w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center text-[#fff6ea] font-display font-bold text-lg sm:text-xl cursor-pointer"
                >
                  ◀
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Steer Right"
                  onPointerDown={() => onMobileInput({ steer: -1 })}
                  onPointerUp={() => onMobileInput({ steer: 0 })}
                  onPointerLeave={() => onMobileInput({ steer: 0 })}
                  onPointerCancel={() => onMobileInput({ steer: 0 })}
                  className="hud-btn w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center text-[#fff6ea] font-display font-bold text-lg sm:text-xl cursor-pointer"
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
            {hud.inVehicle ? (
              <div className="flex flex-col items-end gap-1.5">
                {/* Speed / Altitude / Vehicle Health Telemetry */}
                <div className="hud-panel rounded-lg px-2.5 py-1 flex flex-col gap-1 items-end">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#d6b68d] truncate max-w-[100px] sm:max-w-[150px]">
                      {hud.vehicleName}
                    </span>
                    <span className="font-display font-bold text-base sm:text-xl hud-num text-[#fbbf24]" data-testid="hud-speed">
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
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleVehicle();
                    }}
                    className="hud-btn px-2 sm:px-2.5 h-8 sm:h-9 rounded-lg text-[10px] sm:text-[11px] font-semibold uppercase text-[#fca5a5] cursor-pointer"
                  >
                    Exit [F]
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Honk Horn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onHorn();
                    }}
                    className="hud-btn px-2 sm:px-2.5 h-8 sm:h-9 rounded-lg text-[10px] sm:text-[11px] font-bold text-[#fbbf24] cursor-pointer"
                  >
                    Horn
                  </button>
                  {isAir ? (
                    <>
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label="Descend Aircraft"
                        onPointerDown={() => onMobileInput({ descend: true })}
                        onPointerUp={() => onMobileInput({ descend: false })}
                        onPointerLeave={() => onMobileInput({ descend: false })}
                        onPointerCancel={() => onMobileInput({ descend: false })}
                        className="hud-btn px-2.5 h-8 sm:h-9 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase text-[#bae6fd] cursor-pointer"
                      >
                        DN
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label="Ascend Aircraft"
                        onPointerDown={() => onMobileInput({ ascend: true })}
                        onPointerUp={() => onMobileInput({ ascend: false })}
                        onPointerLeave={() => onMobileInput({ ascend: false })}
                        onPointerCancel={() => onMobileInput({ ascend: false })}
                        className="px-2.5 h-8 sm:h-9 rounded-lg bg-[#0284c7] border border-[#7dd3fc] text-[10px] sm:text-[11px] font-bold uppercase text-white cursor-pointer"
                      >
                        UP
                      </button>
                    </>
                  ) : isRocket ? (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Rocket Boost"
                      onPointerDown={() => onMobileInput({ boost: true })}
                      onPointerUp={() => onMobileInput({ boost: false })}
                      onPointerLeave={() => onMobileInput({ boost: false })}
                      onPointerCancel={() => onMobileInput({ boost: false })}
                      className="px-2.5 h-8 sm:h-9 rounded-lg bg-[#0891b2] border border-[#67e8f9] text-[10px] sm:text-[11px] font-bold uppercase text-white cursor-pointer"
                    >
                      BOOST
                    </button>
                  ) : (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Handbrake"
                      onPointerDown={() => onMobileInput({ handbrake: true })}
                      onPointerUp={() => onMobileInput({ handbrake: false })}
                      onPointerLeave={() => onMobileInput({ handbrake: false })}
                      onPointerCancel={() => onMobileInput({ handbrake: false })}
                      className="hud-btn px-2.5 h-8 sm:h-9 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase text-[#e8d5bd] cursor-pointer"
                    >
                      HB
                    </button>
                  )}
                </div>

                {/* Gas & Reverse Pedals */}
                <div className="flex items-end gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Brake or Reverse"
                    onPointerDown={() => onMobileInput({ brake: true })}
                    onPointerUp={() => onMobileInput({ brake: false })}
                    onPointerLeave={() => onMobileInput({ brake: false })}
                    onPointerCancel={() => onMobileInput({ brake: false })}
                    className="hud-btn w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#7f1d1d]/90 border-[#fca5a5]/50 text-[11px] sm:text-xs font-display font-bold uppercase text-white cursor-pointer"
                  >
                    REV
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Accelerate"
                    onPointerDown={() => onMobileInput({ accel: true })}
                    onPointerUp={() => onMobileInput({ accel: false })}
                    onPointerLeave={() => onMobileInput({ accel: false })}
                    onPointerCancel={() => onMobileInput({ accel: false })}
                    className="w-14 h-12 sm:w-16 sm:h-16 rounded-xl bg-[#d97706] border-2 border-[#fde68a]/80 text-[11px] sm:text-xs font-display font-bold uppercase text-[#140d08] shadow-lg cursor-pointer"
                  >
                    {isAir ? 'FLY' : 'GAS'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Contextual Interact / Enter Vehicle / Recover Sunk Vehicle */}
                <div className="flex flex-wrap justify-end gap-1.5 max-w-[225px] sm:max-w-none">
                  {hud.sunkVehicleId && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onRecoverSunkVehicle();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0369a1] border border-[#7dd3fc]/60 text-white font-display font-bold text-[11px] uppercase tracking-wide shadow-md cursor-pointer"
                    >
                      Recover Sunk Vehicle
                    </button>
                  )}
                  {hud.nearbyVehicle && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleVehicle();
                      }}
                      className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#d97706] text-[#140d08] font-display font-bold text-[11px] sm:text-xs uppercase tracking-wide shadow-md cursor-pointer"
                    >
                      {hud.nearbyVehicle.label} [F]
                    </button>
                  )}
                  {hud.nearbyInteract && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onInteract();
                      }}
                      className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#0f766e] border border-[#5eead4]/50 text-white font-display font-semibold text-[11px] sm:text-xs uppercase tracking-wide shadow-md cursor-pointer"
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
                      onPointerDown={() => onMobileInput({ descend: true })}
                      onPointerUp={() => onMobileInput({ descend: false })}
                      onPointerLeave={() => onMobileInput({ descend: false })}
                      onPointerCancel={() => onMobileInput({ descend: false })}
                      className="hud-btn w-12 h-12 rounded-xl bg-[#0e7490]/90 border-[#67e8f9]/60 text-[10px] font-bold uppercase text-white cursor-pointer"
                    >
                      Dive
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Surface Swim"
                      onPointerDown={() => onMobileInput({ ascend: true })}
                      onPointerUp={() => onMobileInput({ ascend: false })}
                      onPointerLeave={() => onMobileInput({ ascend: false })}
                      onPointerCancel={() => onMobileInput({ ascend: false })}
                      className="w-14 h-14 rounded-xl bg-[#0284c7] border-2 border-[#bae6fd] text-[10px] font-display font-bold uppercase text-white shadow-lg cursor-pointer"
                    >
                      Surface
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Sit or Stand"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleSit();
                      }}
                      className="hud-btn w-11 h-11 sm:w-12 sm:h-12 rounded-xl text-[10px] sm:text-[11px] font-semibold uppercase text-[#e8d5bd] cursor-pointer"
                    >
                      {hud.isSitting ? 'Stand' : 'Sit'}
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Toggle Sprint"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        sprintActiveRef.current = !sprintActiveRef.current;
                        onMobileInput({ sprint: sprintActiveRef.current });
                      }}
                      className="hud-btn w-11 h-11 sm:w-12 sm:h-12 rounded-xl text-[10px] sm:text-[11px] font-semibold uppercase text-[#fbbf24] cursor-pointer"
                    >
                      Run
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Jump"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onJump();
                      }}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#d97706] border-2 border-[#fde68a]/75 text-[11px] sm:text-xs font-display font-bold uppercase text-[#140d08] shadow-lg cursor-pointer"
                    >
                      Jump
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
