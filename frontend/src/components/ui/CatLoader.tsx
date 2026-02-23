'use client';

import React from 'react';

interface CatLoaderProps {
  /** Optional message below the cat */
  message?: string;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Use minimal inline version (no full-page centering) */
  inline?: boolean;
}

/**
 * A playful running-cat loading animation.
 * The cat runs in a circle chasing a dot (like a yarn ball).
 */
export default function CatLoader({ message = 'Loading...', size = 'md', inline = false }: CatLoaderProps) {
  const dimensions = { sm: 48, md: 80, lg: 120 };
  const dim = dimensions[size];
  const orbitR = dim * 0.65;
  const fontSize = size === 'sm' ? 'text-xs' : size === 'md' ? 'text-sm' : 'text-base';

  const content = (
    <div className="flex flex-col items-center gap-3">
      {/* Orbit container */}
      <div className="relative" style={{ width: orbitR * 2 + dim, height: orbitR * 2 + dim }}>
        {/* Track circle (faint) */}
        <div
          className="absolute rounded-full border-2 border-dashed border-brand-200 dark:border-brand-900/40"
          style={{
            width: orbitR * 2,
            height: orbitR * 2,
            top: dim / 2,
            left: dim / 2,
          }}
        />

        {/* Rotating wrapper — cat orbits the center */}
        <div
          className="absolute animate-[catOrbit_2.2s_linear_infinite]"
          style={{
            width: orbitR * 2 + dim,
            height: orbitR * 2 + dim,
            top: 0,
            left: 0,
          }}
        >
          {/* Cat emoji positioned at the edge of orbit */}
          <span
            className="absolute animate-[catBounce_0.35s_ease-in-out_infinite]"
            style={{
              fontSize: dim * 0.55,
              lineHeight: 1,
              top: 0,
              left: '50%',
              transform: 'translateX(-50%)',
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.15))',
            }}
            role="img"
            aria-label="Running cat"
          >
            🐱
          </span>
        </div>

        {/* Yarn ball in the center */}
        <span
          className="absolute animate-[yarnPulse_1.1s_ease-in-out_infinite]"
          style={{
            fontSize: dim * 0.3,
            lineHeight: 1,
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
          }}
          role="img"
          aria-label="Yarn ball"
        >
          🧶
        </span>

        {/* Tiny paw prints that fade */}
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="absolute animate-[pawFade_2.2s_linear_infinite] opacity-0"
            style={{
              fontSize: dim * 0.18,
              animationDelay: `${i * 0.73}s`,
              top: `${50 + 38 * Math.sin(((i * 120 - 30) * Math.PI) / 180)}%`,
              left: `${50 + 38 * Math.cos(((i * 120 - 30) * Math.PI) / 180)}%`,
              transform: 'translate(-50%, -50%)',
            }}
            role="img"
            aria-hidden="true"
          >
            🐾
          </span>
        ))}
      </div>

      {/* Loading message */}
      {message && (
        <p className={`${fontSize} font-medium text-surface-500 dark:text-surface-400 animate-pulse`}>
          {message}
        </p>
      )}
    </div>
  );

  if (inline) return content;

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      {content}
    </div>
  );
}
