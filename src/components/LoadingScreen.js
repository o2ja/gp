// src/components/LoadingScreen.js
import { useEffect, useState } from 'react';
import styles from './LoadingScreen.module.css';

export default function LoadingScreen({ onComplete }) {
  const [phase, setPhase] = useState('drawing'); // drawing → fading → done

  useEffect(() => {
    // Phase 1: SVG draws in — 1.4s
    // Phase 2: Hold briefly — 0.3s
    // Phase 3: Fade out — 0.6s
    const t1 = setTimeout(() => setPhase('fading'), 1700);
    const t2 = setTimeout(() => { setPhase('done'); onComplete?.(); }, 2350);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onComplete]);

  if (phase === 'done') return null;

  return (
    <div className={`${styles.loader} ${phase === 'fading' ? styles.fading : ''}`}>
      <div className={styles.inner}>
        {/* SVG stroke-draw of "Faculty Coffee" wordmark */}
        <svg
          className={styles.wordmark}
          viewBox="0 0 320 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* "Faculty" — large display */}
          <text
            x="160" y="38"
            textAnchor="middle"
            fontFamily="'DM Serif Display', serif"
            fontSize="36"
            fontStyle="normal"
            fill="none"
            stroke="var(--espresso)"
            strokeWidth="0.8"
            strokeDasharray="1000"
            strokeDashoffset="1000"
            className={styles.drawText}
          >
            Faculty
          </text>
          {/* "Coffee" — italic teal */}
          <text
            x="160" y="72"
            textAnchor="middle"
            fontFamily="'DM Serif Display', serif"
            fontSize="28"
            fontStyle="italic"
            fill="none"
            stroke="var(--olive)"
            strokeWidth="0.7"
            strokeDasharray="1000"
            strokeDashoffset="1000"
            className={styles.drawTextDelay}
          >
            Coffee
          </text>
        </svg>

        {/* Tagline fade */}
        <p className={styles.tagline}>Birmingham · Est. 2020</p>

        {/* Thin progress line */}
        <div className={styles.progressBar}>
          <div className={styles.progressFill} />
        </div>
      </div>
    </div>
  );
}
