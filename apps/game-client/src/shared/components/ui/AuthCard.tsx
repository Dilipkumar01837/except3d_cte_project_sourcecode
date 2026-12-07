import type { ReactNode } from 'react';
import { APP_NAME } from '@code-to-escape/shared';

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AuthCard({ title, subtitle, children }: AuthCardProps) {
  return (
    <div className="auth-scene">
      <div className="auth-art" aria-hidden="true">
        <div className="auth-art-copy">
          <span className="auth-kicker">A world unlocked by code</span>
          <p>
            Think.
            <br />
            Type.
            <br />
            <em>Escape.</em>
          </p>
          <span className="auth-art-caption">Your next level is one solution away.</span>
        </div>
      </div>
      <section className="auth-panel">
        <div className="auth-brand">
          <span className="auth-brand-mark">&gt;_</span> {APP_NAME}
        </div>
        <div className="auth-card-3d">
          <div className="auth-card-heading">
            <span className="auth-kicker">PLAYER PORTAL / 01</span>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {children}
        </div>
        <p className="auth-footnote">A small step for your code. A new world for you.</p>
      </section>
    </div>
  );
}
