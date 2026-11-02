'use client';

import type { ReactNode } from 'react';
import { KeyRound, Languages, ShieldCheck, Store } from 'lucide-react';
import type { GradientName } from '@cafeos/design-tokens';
import { CafeOSLogo, GlassCard, LanguageToggle, ThemeToggle } from '@cafeos/design-system';

const POINT_ICONS = [ShieldCheck, Languages, Store];

export interface AuthLayoutProps {
  gradient: GradientName;
  headline: string;
  points: readonly [string, string, string];
  logoSuffix?: string;
  children: ReactNode;
}

/** Split-screen shell for every public auth page: brand panel on desktop, compact brand strip on phones. */
export function AuthLayout({ gradient, headline, points, logoSuffix, children }: AuthLayoutProps) {
  return (
    <div className="cos-auth">
      <aside className="cos-auth__brand" data-gradient={gradient}>
        <span className="cos-auth__orb cos-auth__orb--a" aria-hidden="true" />
        <span className="cos-auth__orb cos-auth__orb--b" aria-hidden="true" />
        <div className="cos-auth__brandtop">
          <span className="cos-auth__logo">
            <CafeOSLogo suffix={logoSuffix} />
          </span>
        </div>
        <div className="cos-auth__pitch">
          <p className="cos-auth__headline">{headline}</p>
          <ul className="cos-auth__points">
            {points.map((p, i) => {
              const Icon = POINT_ICONS[i] ?? KeyRound;
              return (
                <li key={p}>
                  <GlassCard className="cos-auth__point">
                    <Icon size={20} aria-hidden="true" />
                    <span>{p}</span>
                  </GlassCard>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
      <main className="cos-auth__main" id="main">
        <div className="cos-auth__tools">
          <LanguageToggle />
          <ThemeToggle />
        </div>
        <div className="cos-auth__card">{children}</div>
        <p className="cos-auth__foot">© CafeOS</p>
      </main>
    </div>
  );
}
