import { useEffect, useState } from 'react';
import BrandLogo from './BrandLogo';

const SPLASH_KEY = 'freelancer_hub_splash_seen';

export default function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    try {
      const hasToken = Boolean(localStorage.getItem('freelancer_token'));
      if (hasToken) return false;
      return !sessionStorage.getItem(SPLASH_KEY);
    } catch {
      return true;
    }
  });
  const [fading, setFading] = useState(false);

  const dismiss = () => {
    setFading(true);
    try {
      sessionStorage.setItem(SPLASH_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setTimeout(() => setVisible(false), 320);
  };

  useEffect(() => {
    if (!visible) return;
    const fadeTimer = setTimeout(() => setFading(true), 1050);
    const hideTimer = setTimeout(() => {
      try {
        sessionStorage.setItem(SPLASH_KEY, '1');
      } catch {
        // ignore
      }
      setVisible(false);
    }, 1380);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className={`splash-overlay ${fading ? 'splash-fade-out' : ''}`}
      role="status"
      aria-label="Loading Freelancer Hub"
    >
      <div className="splash-card">
        <div className="splash-logo-wrap">
          <BrandLogo size={54} showTagline light />
        </div>
        <p className="splash-tagline">
          India&apos;s Multi-Category Freelance Marketplace &bull; 35+ Domains &bull; INR (&#8377;)
        </p>
        <div className="splash-progress-track">
          <div className="splash-progress-bar" />
        </div>
        <button type="button" className="splash-skip-btn" onClick={dismiss}>
          Enter Marketplace
        </button>
      </div>
    </div>
  );
}
