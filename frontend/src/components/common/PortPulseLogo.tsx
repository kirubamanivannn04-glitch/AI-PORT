import React from 'react';

interface PortPulseLogoProps {
  showTagline?: boolean;
  compact?: boolean;
  lightText?: boolean;
  stacked?: boolean;
}

export const PortPulseLogo: React.FC<PortPulseLogoProps> = ({
  showTagline = false,
  compact = false,
  lightText = true,
  stacked = false,
}) => {
  const portColor = lightText ? '#F4F8FC' : '#082B43';

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: stacked ? 'column' : 'row',
        alignItems: 'center',
        gap: stacked ? 4 : compact ? 9 : 12,
      }}
    >
      <svg
        width={compact ? 42 : 56}
        height={compact ? 32 : 42}
        viewBox="0 0 80 56"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="PORT PULSE Logo"
      >
        <defs>
          <linearGradient id="ppShipWave" x1="6" y1="8" x2="74" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#082B43" />
            <stop offset="48%" stopColor="#1CA3B8" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <linearGradient id="ppWaveBottom" x1="8" y1="36" x2="72" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0E8AC7" />
            <stop offset="55%" stopColor="#32C5C7" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>

        {/* Container Ship Silhouette */}
        <path
          d="M16 32L22 22H44L56 32H16Z"
          fill={lightText ? '#176B91' : '#082B43'}
        />
        {/* Ship Containers & Bridge */}
        <rect x="24" y="16" width="7" height="6" rx="1" fill="#0E8AC7" />
        <rect x="33" y="15" width="7" height="7" rx="1" fill="#32C5C7" />
        <rect x="42" y="18" width="6" height="4" rx="1" fill="#6366F1" />
        <rect x="27" y="11" width="5" height="5" rx="1" fill={lightText ? '#F4F8FC' : '#082B43'} />

        {/* Sweeping Ocean Waves */}
        <path
          d="M6 34C18 28 31 39 46 35C57 32 66 28 74 31C64 38 50 43 34 39C21 36 12 37 6 34Z"
          fill="url(#ppShipWave)"
        />
        <path
          d="M10 43C24 38 38 48 54 44C63 42 69 39 74 41C62 49 46 52 30 47C20 44 14 45 10 43Z"
          fill="url(#ppWaveBottom)"
        />
      </svg>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <div
          className="font-display"
          style={{
            fontSize: compact ? 18 : 26,
            fontWeight: 800,
            letterSpacing: '0.03em',
            lineHeight: 1.05,
            display: 'inline-flex',
            gap: 5,
          }}
        >
          <span style={{ color: portColor }}>PORT</span>
          <span
            style={{
              background: 'linear-gradient(90deg, #1D6FE8 0%, #7C3AED 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            PULSE
          </span>
        </div>

        {showTagline && (
          <>
            <div style={{ width: 1.5, height: 22, background: 'rgba(8, 43, 67, 0.35)' }} />
            <div style={{ fontSize: 15, fontWeight: 500, color: '#082B43', fontStyle: 'italic' }}>
              Right Speed. Right Time. Right Berth.
            </div>
          </>
        )}
      </div>
    </div>
  );
};
