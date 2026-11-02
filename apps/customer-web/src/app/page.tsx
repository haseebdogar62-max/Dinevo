import { cookies } from 'next/headers';
import { cookieNames } from '@cafeos/web-core/server';
import { Landing } from '@/components/Landing';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { bff } from '@/lib/bff';

export default async function HomePage() {
  const jar = await cookies();
  const names = cookieNames(bff);
  const signedIn = jar.has(names.at) || jar.has(names.rt);
  const adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL ?? 'http://localhost:3001';
  return (
    <>
      <SiteHeader signedIn={signedIn} />
      <main id="main">
        <Landing signedIn={signedIn} adminUrl={adminUrl} />
      </main>
      <SiteFooter />
    </>
  );
}
