import React, { useId, useMemo } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { getMismatchPinOffset, getNotchDepth, type OtpVerifyState } from './otpVerifyMachine';

export interface GoldKeySvgProps {
  digits: string[];
  activeIndex: number;
  state: OtpVerifyState;
  lastCutIndex: number | null;
  cutNonce: number;
  goldColor?: string;
  reducedMotion?: boolean;
}

export interface GoldPadlockSvgProps {
  digits: string[];
  state: OtpVerifyState;
  brandName: string;
  goldColor?: string;
  successColor?: string;
  dangerColor?: string;
  reducedMotion?: boolean;
}

export interface VerifiedSealProps {
  successColor?: string;
  reducedMotion?: boolean;
}

const SPARK_VECTORS = [
  { x: -12, y: -14, r: 2.2 },
  { x: -4, y: -18, r: 1.8 },
  { x: 6, y: -16, r: 2.1 },
  { x: 13, y: -11, r: 1.6 },
  { x: -9, y: -6, r: 1.5 },
  { x: 10, y: -4, r: 1.7 },
];

const SHARD_SPECS = [
  { x: -94, y: -66, rot: -155, w: 16, h: 11, tone: 'gold' as const },
  { x: -72, y: -96, rot: -92, w: 14, h: 15, tone: 'dark' as const },
  { x: -34, y: -106, rot: 48, w: 17, h: 10, tone: 'gold' as const },
  { x: 14, y: -102, rot: 118, w: 15, h: 12, tone: 'dark' as const },
  { x: 58, y: -88, rot: 165, w: 18, h: 11, tone: 'gold' as const },
  { x: 96, y: -52, rot: 85, w: 13, h: 14, tone: 'dark' as const },
  { x: 108, y: -8, rot: 140, w: 16, h: 10, tone: 'gold' as const },
  { x: 94, y: 44, rot: 210, w: 15, h: 13, tone: 'dark' as const },
  { x: 64, y: 78, rot: 132, w: 16, h: 11, tone: 'gold' as const },
  { x: 18, y: 88, rot: -42, w: 14, h: 12, tone: 'dark' as const },
  { x: -28, y: 84, rot: -118, w: 17, h: 10, tone: 'gold' as const },
  { x: -72, y: 66, rot: -160, w: 14, h: 13, tone: 'dark' as const },
  { x: -102, y: 24, rot: -112, w: 15, h: 10, tone: 'gold' as const },
  { x: -98, y: -22, rot: -74, w: 13, h: 11, tone: 'dark' as const },
  { x: -46, y: -54, rot: -65, w: 11, h: 9, tone: 'gold' as const },
  { x: 46, y: -48, rot: 74, w: 12, h: 10, tone: 'dark' as const },
  { x: 42, y: 46, rot: 154, w: 12, h: 9, tone: 'gold' as const },
  { x: -44, y: 44, rot: -145, w: 11, h: 10, tone: 'dark' as const },
  { x: 0, y: -74, rot: 28, w: 12, h: 9, tone: 'gold' as const },
  { x: 0, y: 66, rot: -28, w: 12, h: 9, tone: 'dark' as const },
];

/** Compute exact X centers for N notch columns aligned to 78% blade span (0..234 of 300). */
export function getKeyColumnCenters(length: number): number[] {
  const bladeEnd = 234;
  if (length <= 0) return [];
  return Array.from({ length }, (_, idx) => Math.round((((idx + 0.5) / length) * bladeEnd) * 10) / 10);
}

/**
 * Layered metallic gold key SVG with trefoil bow on the right, riveted collar,
 * inner shadow bevel, dynamic digit-depth bitting cuts, and spark burst on typing.
 */
export const DefaultGoldKeySvg: React.FC<GoldKeySvgProps> = ({
  digits,
  activeIndex,
  state,
  lastCutIndex,
  cutNonce,
  goldColor = '#eab308',
  reducedMotion = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const colCenters = useMemo(() => getKeyColumnCenters(digits.length), [digits.length]);

  // Build dynamic blade top contour from tip (x=4) through notches to collar (x=234)
  const bladePath = useMemo(() => {
    const topY = 24;
    const botY = 48;
    const tipX = 4;
    const collarX = 234;
    const halfW = 8.5;

    let d = `M ${tipX + 4} ${topY}`;
    digits.forEach((digit, idx) => {
      const cx = colCenters[idx];
      const depth = getNotchDepth(digit);
      const leftShoulder = cx - halfW;
      const rightShoulder = cx + halfW;
      if (depth > 0) {
        const bottomNotchY = topY + depth;
        d += ` L ${leftShoulder} ${topY} L ${cx - 3.2} ${bottomNotchY} L ${cx + 3.2} ${bottomNotchY} L ${rightShoulder} ${topY}`;
      } else {
        d += ` L ${leftShoulder} ${topY} L ${rightShoulder} ${topY}`;
      }
    });
    d += ` L ${collarX} ${topY} L ${collarX} ${botY} L ${tipX + 4} ${botY} L ${tipX} ${botY - 5} L ${tipX} ${topY + 5} Z`;
    return d;
  }, [digits, colCenters]);

  const sparkX = lastCutIndex !== null ? (colCenters[lastCutIndex] ?? null) : null;

  return (
    <svg
      viewBox="0 0 300 72"
      className="h-auto w-full overflow-visible select-none"
      role="img"
      aria-label="Dynamic key blade cut by entered code digits"
    >
      <defs>
        <linearGradient id={`key-gold-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff7cc" />
          <stop offset="28%" stopColor="#facc15" />
          <stop offset="62%" stopColor={goldColor} />
          <stop offset="100%" stopColor="#92600a" />
        </linearGradient>
        <linearGradient id={`key-bevel-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#713f12" stopOpacity="0.85" />
        </linearGradient>
        <filter id={`key-shadow-${uid}`} x="-10%" y="-20%" width="120%" height="150%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#78350f" floodOpacity="0.24" />
        </filter>
      </defs>

      <g filter={`url(#key-shadow-${uid})`}>
        {/* Blade body with live dynamic notches */}
        <m.path
          d={bladePath}
          fill={`url(#key-gold-${uid})`}
          stroke="#a16207"
          strokeWidth="1.2"
          strokeLinejoin="round"
          animate={{ d: bladePath }}
          transition={
            reducedMotion
              ? { duration: 0.1 }
              : { type: 'spring', stiffness: 460, damping: 28, mass: 0.5 }
          }
        />

        {/* Blade center fuller groove (inner shadow detail) */}
        <rect
          x="12"
          y="39"
          width="216"
          height="3.5"
          rx="1.75"
          fill="#78350f"
          opacity="0.28"
        />
        <rect
          x="12"
          y="39.5"
          width="216"
          height="1.2"
          rx="0.6"
          fill="#fef9c3"
          opacity="0.45"
        />

        {/* Collar + rivets */}
        <rect
          x="232"
          y="20"
          width="12"
          height="32"
          rx="3.5"
          fill={`url(#key-gold-${uid})`}
          stroke="#854d0e"
          strokeWidth="1.2"
        />
        <circle cx="238" cy="27" r="1.6" fill="#78350f" opacity="0.65" />
        <circle cx="238" cy="45" r="1.6" fill="#78350f" opacity="0.65" />

        {/* Trefoil (3-lobe) ornate key head bow on the right */}
        <g transform="translate(269, 36) scale(0.84)">
          {/* Outer trefoil silhouette */}
          <path
            d="M -34 -8 C -30 -24, -12 -32, 0 -22 C 12 -32, 32 -24, 34 -8 C 42 4, 34 22, 18 22 C 10 30, -8 30, -18 22 C -34 22, -40 4, -34 -8 Z"
            fill={`url(#key-gold-${uid})`}
            stroke="#854d0e"
            strokeWidth="1.4"
          />
          {/* Inner bevel ring */}
          <path
            d="M -27 -5 C -24 -17, -10 -24, 0 -16 C 10 -24, 24 -17, 27 -5 C 32 3, 27 16, 14 16 C 7 22, -7 22, -14 16 C -27 16, -31 3, -27 -5 Z"
            fill="none"
            stroke={`url(#key-bevel-${uid})`}
            strokeWidth="1.4"
            opacity="0.7"
          />
          {/* Trefoil cutout loops */}
          <circle cx="0" cy="-10" r="6.2" fill="#ffffff" stroke="#a16207" strokeWidth="1.1" />
          <circle cx="-11" cy="7" r="5.6" fill="#ffffff" stroke="#a16207" strokeWidth="1.1" />
          <circle cx="11" cy="7" r="5.6" fill="#ffffff" stroke="#a16207" strokeWidth="1.1" />
          {/* Decorative center rivet */}
          <circle cx="0" cy="1.5" r="2.2" fill="#92400e" opacity="0.7" />
        </g>
      </g>

      {/* Active column highlight marker on blade */}
      {state !== 'verifying' && state !== 'success' && activeIndex >= 0 && colCenters[activeIndex] != null && (
        <rect
          x={colCenters[activeIndex] - 6}
          y="22.5"
          width="12"
          height="2.5"
          rx="1.25"
          fill="#6366f1"
          opacity="0.75"
        />
      )}

      {/* Gold spark/dust burst + warm radial cut flash on newly cut notch */}
      <AnimatePresence>
        {!reducedMotion && state === 'typing' && sparkX !== null && cutNonce > 0 && (
          <g key={`spark-${cutNonce}`} transform={`translate(${sparkX}, 25)`}>
            <m.circle
              r={15}
              fill="#fde047"
              initial={{ opacity: 0.72, scale: 0.25 }}
              animate={{ opacity: 0, scale: 1.5 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.32, ease: 'easeOut' }}
            />
            {SPARK_VECTORS.map((sp, i) => (
              <m.circle
                key={i}
                r={sp.r}
                fill="#fef08a"
                stroke="#f59e0b"
                strokeWidth="0.6"
                initial={{ opacity: 1, x: 0, y: 0, scale: 1.1 }}
                animate={{ opacity: 0, x: sp.x, y: sp.y, scale: 0.25 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
              />
            ))}
          </g>
        )}
      </AnimatePresence>
    </svg>
  );
};

/**
 * Layered metallic gold padlock with cutaway 6-pin inspection window,
 * digit labels above each pin, brand engraving, shackle lift, light sweep,
 * crimson mismatch state, and green aligned state.
 */
export const DefaultGoldPadlockSvg: React.FC<GoldPadlockSvgProps> = ({
  digits,
  state,
  brandName,
  goldColor = '#eab308',
  successColor = '#16a34a',
  dangerColor = '#dc2626',
  reducedMotion = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const isError = state === 'error';
  const isSuccess = state === 'success';
  const isVerifying = state === 'verifying';

  const shackleY = isSuccess ? -13 : isVerifying ? -3 : 0;
  const shackleRotate = isSuccess ? -14 : 0;

  return (
    <svg
      viewBox="0 0 220 144"
      className="h-auto w-full overflow-visible select-none"
      role="img"
      aria-label={`${brandName} security padlock showing ${digits.length} pin tumblers`}
    >
      <defs>
        <linearGradient id={`lock-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="32%" stopColor="#facc15" />
          <stop offset="68%" stopColor={goldColor} />
          <stop offset="100%" stopColor="#92600a" />
        </linearGradient>
        <linearGradient id={`lock-red-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="38%" stopColor={dangerColor} />
          <stop offset="100%" stopColor="#7f1d1d" />
        </linearGradient>
        <linearGradient id={`lock-shackle-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#ca8a04" />
        </linearGradient>
        <linearGradient id={`pin-sweep-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`window-clip-${uid}`}>
          <rect x="30" y="64" width="160" height="44" rx="10" />
        </clipPath>
        <filter id={`lock-shadow-${uid}`} x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow
            dx="0"
            dy="6"
            stdDeviation="5"
            floodColor={isError ? '#991b1b' : isSuccess ? '#15803d' : '#78350f'}
            floodOpacity={isError ? '0.45' : '0.28'}
          />
        </filter>
      </defs>

      {/* Ambient state glow behind lock */}
      {(isError || isSuccess) && (
        <ellipse
          cx="110"
          cy="94"
          rx="86"
          ry="44"
          fill={isError ? dangerColor : successColor}
          opacity={isError ? 0.22 : 0.24}
        />
      )}

      {/* Animated Shackle */}
      <m.g
        style={{ transformOrigin: '164px 52px' }}
        animate={{ y: shackleY, rotate: shackleRotate }}
        transition={
          reducedMotion
            ? { duration: 0.15 }
            : { type: 'spring', stiffness: 320, damping: 22 }
        }
      >
        <path
          d="M 58 56 V 34 C 58 14, 162 14, 162 34 V 56"
          fill="none"
          stroke={isError ? '#991b1b' : `url(#lock-shackle-${uid})`}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 58 54 V 34 C 58 18, 162 18, 162 34 V 54"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.38"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </m.g>

      {/* Padlock Body */}
      <g filter={`url(#lock-shadow-${uid})`}>
        <rect
          x="18"
          y="46"
          width="184"
          height="88"
          rx="20"
          fill={isError ? `url(#lock-red-${uid})` : `url(#lock-gold-${uid})`}
          stroke={isError ? '#7f1d1d' : '#854d0e'}
          strokeWidth="1.5"
        />
        {/* Inner shadow bevel frame */}
        <rect
          x="23"
          y="51"
          width="174"
          height="78"
          rx="16"
          fill="none"
          stroke="#ffffff"
          strokeOpacity={isError ? 0.18 : 0.45}
          strokeWidth="1.2"
        />

        {/* Perimeter & Corner Micro-Rivets */}
        {[
          [30, 56],
          [56, 54],
          [82, 54],
          [110, 54],
          [138, 54],
          [164, 54],
          [190, 56],
          [26, 76],
          [26, 98],
          [194, 76],
          [194, 98],
          [30, 124],
          [56, 126],
          [82, 126],
          [138, 126],
          [164, 126],
          [190, 124],
        ].map(([rx, ry], idx) => (
          <g key={idx}>
            <circle cx={rx} cy={ry} r="2.2" fill={isError ? '#450a0a' : '#78350f'} opacity="0.52" />
            <circle cx={rx - 0.5} cy={ry - 0.5} r="0.9" fill="#fef9c3" opacity="0.68" />
          </g>
        ))}

        {/* Cutaway Window Showing 6 Spring-Loaded Pins */}
        <rect
          x="30"
          y="64"
          width="160"
          height="44"
          rx="10"
          fill={isError ? '#2a0808' : '#18181b'}
          stroke={isError ? '#ef4444' : isSuccess ? successColor : '#a16207'}
          strokeWidth="1.4"
        />

        <g clipPath={`url(#window-clip-${uid})`}>
          {/* Shear line */}
          <line
            x1="32"
            y1="88"
            x2="188"
            y2="88"
            stroke={isSuccess ? '#4ade80' : isError ? '#f87171' : '#eab308'}
            strokeOpacity="0.4"
            strokeDasharray="3 3"
            strokeWidth="1"
          />

          {digits.map((digit, idx) => {
            const count = Math.max(digits.length, 1);
            const spacing = 132 / Math.max(count - 1, 1);
            const cx = count === 1 ? 110 : 44 + idx * spacing;
            const depth = getNotchDepth(digit);
            const pinTranslateY = isError
              ? getMismatchPinOffset(idx)
              : isSuccess
                ? 0
                : Math.min(7, depth * 0.35);

            return (
              <g key={idx}>
                {/* Individual recessed vertical pin channel */}
                <rect
                  x={cx - 7.5}
                  y="66"
                  width="15"
                  height="40"
                  rx="4.5"
                  fill={isError ? '#3b0707' : '#09090b'}
                  stroke={isError ? '#991b1b' : isSuccess ? '#15803d' : '#27272a'}
                  strokeWidth="0.75"
                />

                {/* Digit label above its pin */}
                <text
                  x={cx}
                  y="74.5"
                  textAnchor="middle"
                  fill={isSuccess ? '#86efac' : isError ? '#fca5a5' : '#fef08a'}
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {digit || '•'}
                </text>

                {/* Spring coil hint */}
                <path
                  d={`M ${cx - 3} 76 L ${cx + 3} 78 L ${cx - 3} 80 L ${cx + 3} 82`}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1"
                  opacity="0.55"
                />

                {/* Moving spring-loaded pin */}
                <m.g
                  animate={{ y: pinTranslateY }}
                  transition={
                    reducedMotion
                      ? { duration: 0.1 }
                      : { type: 'spring', stiffness: 420, damping: 20, delay: idx * 0.03 }
                  }
                >
                  <rect
                    x={cx - 4.5}
                    y="80"
                    width="9"
                    height="19"
                    rx="3"
                    fill={isSuccess ? '#4ade80' : isError ? '#f87171' : '#facc15'}
                    stroke={isSuccess ? '#15803d' : isError ? '#991b1b' : '#854d0e'}
                    strokeWidth="0.9"
                  />
                  <rect
                    x={cx - 2}
                    y="82"
                    width="2"
                    height="13"
                    rx="1"
                    fill="#ffffff"
                    opacity="0.45"
                  />
                </m.g>
              </g>
            );
          })}

          {/* Verifying light sweep across pins */}
          {isVerifying && !reducedMotion && (
            <m.rect
              x="0"
              y="62"
              width="52"
              height="48"
              fill={`url(#pin-sweep-${uid})`}
              initial={{ x: -30 }}
              animate={{ x: 210 }}
              transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </g>

        {/* Brand engraving on padlock lower plate */}
        <text
          x="110"
          y="122"
          textAnchor="middle"
          fill={isError ? '#fecaca' : '#713f12'}
          opacity="0.82"
          fontSize="8"
          fontWeight="800"
          letterSpacing="1.6"
        >
          {brandName.toUpperCase()}
        </text>
      </g>
    </svg>
  );
};

/**
 * Gold & black shard explosion emanating from a green radial burst when unlocked.
 */
export const LockShatterBurst: React.FC<{
  successColor?: string;
  reducedMotion?: boolean;
}> = ({ successColor = '#16a34a', reducedMotion = false }) => {
  if (reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
    >
      {/* Green radial flash */}
      <m.div
        initial={{ opacity: 0.85, scale: 0.35 }}
        animate={{ opacity: 0, scale: 1.75 }}
        transition={{ duration: 0.75, ease: 'easeOut' }}
        style={{
          background: `radial-gradient(circle, ${successColor}55 0%, ${successColor}18 48%, transparent 72%)`,
        }}
        className="absolute h-40 w-40 rounded-full"
      />

      {/* Outward flying gold & black shards */}
      <svg viewBox="-110 -110 220 220" className="h-44 w-44 overflow-visible">
        {SHARD_SPECS.map((shard, idx) => (
          <m.polygon
            key={idx}
            points={`0,0 ${shard.w},3 ${shard.w * 0.5},${shard.h}`}
            fill={shard.tone === 'gold' ? '#facc15' : '#18181b'}
            stroke={shard.tone === 'gold' ? '#a16207' : '#3f3f46'}
            strokeWidth="0.8"
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
            animate={{
              x: shard.x,
              y: shard.y,
              rotate: shard.rot,
              opacity: 0,
              scale: 0.55,
            }}
            transition={{ duration: 0.92, ease: [0.16, 1, 0.3, 1], delay: (idx % 3) * 0.025 }}
          />
        ))}
      </svg>
    </div>
  );
};

/**
 * Green scalloped seal with white checkmark and two expanding ripple rings.
 */
export const VerifiedScallopedSeal: React.FC<VerifiedSealProps> = ({
  successColor = '#16a34a',
  reducedMotion = false,
}) => {
  // 12-lobe scalloped rosette path centered at (40, 40)
  const rosettePath = useMemo(() => {
    const lobes = 12;
    const outerR = 35;
    const innerR = 29;
    const cx = 40;
    const cy = 40;
    const pts: string[] = [];
    for (let i = 0; i < lobes; i += 1) {
      const a0 = (i / lobes) * Math.PI * 2;
      const aMid = ((i + 0.5) / lobes) * Math.PI * 2;
      const a1 = ((i + 1) / lobes) * Math.PI * 2;
      const x0 = cx + Math.cos(a0) * innerR;
      const y0 = cy + Math.sin(a0) * innerR;
      const xCtrl = cx + Math.cos(aMid) * outerR;
      const yCtrl = cy + Math.sin(aMid) * outerR;
      const x1 = cx + Math.cos(a1) * innerR;
      const y1 = cy + Math.sin(a1) * innerR;
      if (i === 0) pts.push(`M ${x0.toFixed(2)} ${y0.toFixed(2)}`);
      pts.push(`Q ${xCtrl.toFixed(2)} ${yCtrl.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)}`);
    }
    return `${pts.join(' ')} Z`;
  }, []);

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-24 w-24 items-center justify-center">
        {!reducedMotion && (
          <>
            <m.span
              aria-hidden="true"
              initial={{ scale: 0.7, opacity: 0.65 }}
              animate={{ scale: 1.65, opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              style={{ borderColor: successColor }}
              className="absolute inset-2 rounded-full border-2"
            />
            <m.span
              aria-hidden="true"
              initial={{ scale: 0.7, opacity: 0.5 }}
              animate={{ scale: 1.95, opacity: 0 }}
              transition={{ duration: 1.05, ease: 'easeOut', delay: 0.16 }}
              style={{ borderColor: successColor }}
              className="absolute inset-2 rounded-full border-2"
            />
          </>
        )}

        <m.svg
          viewBox="0 0 80 80"
          className="relative h-20 w-20 overflow-visible drop-shadow-[0_10px_20px_rgba(22,163,74,0.28)]"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.45, rotate: -15 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={
            reducedMotion
              ? { duration: 0.2 }
              : { type: 'spring', stiffness: 360, damping: 20, delay: 0.12 }
          }
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="seal-grad" cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#4ade80" />
              <stop offset="55%" stopColor={successColor} />
              <stop offset="100%" stopColor="#15803d" />
            </radialGradient>
          </defs>
          <path d={rosettePath} fill="url(#seal-grad)" />
          <circle cx="40" cy="40" r="22" fill="none" stroke="#ffffff" strokeOpacity="0.34" strokeWidth="1.5" />
          <m.path
            d="M 29.5 40.5 L 36.5 47.5 L 51 33"
            fill="none"
            stroke="#ffffff"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reducedMotion ? { opacity: 1 } : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.35, ease: 'easeOut', delay: 0.24 }}
          />
        </m.svg>
      </div>

      <m.span
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.26 }}
        className="mt-1 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-700"
      >
        Verified
      </m.span>
    </div>
  );
};
