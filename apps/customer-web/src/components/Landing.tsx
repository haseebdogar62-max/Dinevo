'use client';

import { Bike, Search, ShieldCheck, ShoppingBag, Store, Wallet } from 'lucide-react';
import {
  Button,
  Card,
  FadeIn,
  GlassCard,
  GradientButton,
  Illustration,
} from '@cafeos/design-system';
import { useAppT } from '@/messages';

export function Landing({ signedIn, adminUrl }: { signedIn: boolean; adminUrl: string }) {
  const at = useAppT();
  const steps = [
    { key: 'choose', icon: <Search size={24} />, module: 'orders' as const },
    { key: 'order', icon: <ShoppingBag size={24} />, module: 'menu' as const },
    { key: 'track', icon: <Bike size={24} />, module: 'delivery' as const },
  ];
  return (
    <div>
      <section className="cos-hero" data-gradient="sunset" aria-labelledby="hero-title">
        <span className="cos-hero__orb cos-hero__orb--a" aria-hidden="true" />
        <span className="cos-hero__orb cos-hero__orb--b" aria-hidden="true" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-24">
          <FadeIn className="grid gap-6">
            <p className="cos-hero__eyebrow">{at('hero.eyebrow')}</p>
            <h1 id="hero-title" className="cos-hero__title">
              {at('hero.title')}
            </h1>
            <p className="cos-hero__body">{at('hero.body')}</p>
            <div className="flex flex-wrap gap-3">
              {signedIn ? (
                <Button intent="dashboard" size="lg" href="/account">
                  {at('hero.signedIn')}
                </Button>
              ) : (
                <>
                  <GradientButton gradient="brand" size="lg" href="/register">
                    {at('hero.primary')}
                  </GradientButton>
                  <Button intent="dashboard" size="lg" href="/login">
                    {at('hero.secondary')}
                  </Button>
                </>
              )}
            </div>
          </FadeIn>
          <FadeIn delay={120} className="grid justify-items-center gap-4">
            <div className="cos-hero__art" aria-hidden="true">
              <Illustration name="menu" size={300} />
            </div>
            <GlassCard className="flex max-w-sm items-center gap-3">
              <ShieldCheck size={22} aria-hidden="true" className="shrink-0" />
              <span>{at('safe.body')}</span>
            </GlassCard>
          </FadeIn>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="how-title">
        <div className="grid gap-2 text-center">
          <h2 id="how-title" className="text-3xl font-extrabold">
            {at('how.title')}
          </h2>
          <p className="text-fg-2">{at('how.subtitle')}</p>
        </div>
        <ol className="mt-10 grid gap-5 lg:grid-cols-3">
          {steps.map((s, i) => (
            <FadeIn key={s.key} as="li" delay={i * 90}>
              <Card
                interactive
                padding="lg"
                className="grid h-full content-start gap-3"
                data-module={s.module}
              >
                <span className="cos-chip" aria-hidden="true">
                  {s.icon}
                </span>
                <h3 className="text-xl font-extrabold">
                  {at(`how.steps.${s.key as 'choose'}.title`)}
                </h3>
                <p className="text-fg-2">{at(`how.steps.${s.key as 'choose'}.body`)}</p>
              </Card>
            </FadeIn>
          ))}
        </ol>
        <p className="mt-6 text-center text-fg-muted">{at('how.note')}</p>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6" aria-labelledby="pay-title">
        <div className="cos-band" data-gradient="ocean">
          <span className="cos-chip bg-surface text-fg" aria-hidden="true">
            <Wallet size={24} />
          </span>
          <div className="grid gap-2">
            <h2 id="pay-title" className="text-2xl font-extrabold">
              {at('pay.title')}
            </h2>
            <p className="max-w-3xl">{at('pay.body')}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6" aria-labelledby="owners-title">
        <div className="cos-band cos-band--row" data-gradient="royal">
          <div className="grid gap-2">
            <h2 id="owners-title" className="flex items-center gap-2 text-2xl font-extrabold">
              <Store size={24} aria-hidden="true" />
              {at('owners.title')}
            </h2>
            <p>{at('owners.body')}</p>
          </div>
          <Button intent="dashboard" size="lg" href={adminUrl}>
            {at('owners.cta')}
          </Button>
        </div>
      </section>
    </div>
  );
}
