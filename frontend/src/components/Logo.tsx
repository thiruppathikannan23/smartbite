import React from 'react';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
}

/**
 * SmartBite brand mark: leaf/bite-shaped glyph in forest green (#12372A) with an orange (#E07A2F) dot.
 */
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
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Leaf / plate silhouette with a clean diagonal bite cutout */}
        <path
          d="M18 3C10.2 3 4 9.2 4 17C4 25.4 10.6 32 19 32C26.2 32 31.8 27.1 32.8 20.4C29.4 20.8 26.2 19.1 24.8 16.2C23.5 13.4 24.4 9.9 26.9 7.8C24.5 4.8 21.4 3 18 3Z"
          fill="#12372A"
        />
        {/* Crisp inner vein */}
        <path
          d="M12.5 23.5C14.2 19.2 16.6 15.8 19.8 12.8"
          stroke="#F6F1E7"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Signature orange bite / live pulse dot */}
        <circle cx="28.5" cy="11.5" r="4.2" fill="#E07A2F" />
      </svg>
      {showWordmark && (
        <span style={{ display: 'inline-flex', flexDirection: 'column', lineHeight: 1.05 }}>
          <span
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: `${Math.round(size * 0.86)}px`,
              fontWeight: 400,
              letterSpacing: '-0.015em',
            }}
          >
            Smart<em style={{ fontStyle: 'italic' }}>Bite</em>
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
