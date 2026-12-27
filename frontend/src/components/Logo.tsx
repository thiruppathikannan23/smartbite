import React from 'react';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
}

/** SmartBite mark: copper serving dome on a deep green seal. */
export const Logo: React.FC<LogoProps> = ({ size = 28, showWordmark = true, subtitle }) => {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        color: 'var(--forest)',
        textDecoration: 'none',
      }}
    >
      <img src="/logo-mark.png" width={Math.round(size * 1.35)} height={Math.round(size * 1.35)} alt="" />
      {showWordmark && (
        <span style={{ display: 'inline-flex', flexDirection: 'column', lineHeight: 1.05 }}>
          <span
            style={{
              fontFamily: 'var(--font-logo)',
              fontSize: `${Math.round(size * 0.86)}px`,
              fontWeight: 600,
              letterSpacing: '-0.015em',
            }}
          >
            Smart<em style={{ fontStyle: 'normal', color: 'var(--logo-copper)' }}>Bite</em>
          </span>
          {subtitle && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: 'var(--forest-muted)',
              }}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
