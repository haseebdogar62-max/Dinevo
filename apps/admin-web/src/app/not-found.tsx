import Link from 'next/link';

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        textAlign: 'center',
      }}
    >
      <div>
        <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>404</h1>
        <p>This page does not exist.</p>
        <p>
          <Link href="/">CafeOS Admin</Link>
        </p>
      </div>
    </main>
  );
}
