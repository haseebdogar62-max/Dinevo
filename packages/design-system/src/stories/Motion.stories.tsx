import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { AddToCartButton, Button, CartLine, FadeIn, PageTransition, SplashScreen } from '../index';
import { Row, Section } from './helpers';

const meta: Meta = { title: 'Components/Motion', parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

function Cart() {
  const [lines, setLines] = useState([
    { id: 'a', name: 'Chicken Karahi', price: 'Rs 1,450', qty: 1 },
    { id: 'b', name: 'Garlic Naan', price: 'Rs 80', qty: 3 },
  ]);
  return (
    <ul className="story-narrow">
      {lines.map((l) => (
        <CartLine
          key={l.id}
          name={l.name}
          price={l.price}
          quantity={l.qty}
          removeLabel="Remove"
          decreaseLabel="Decrease"
          increaseLabel="Increase"
          onQuantityChange={(q) =>
            setLines((p) => p.map((x) => (x.id === l.id ? { ...x, qty: q } : x)))
          }
          onRemove={() => setLines((p) => p.filter((x) => x.id !== l.id))}
        />
      ))}
    </ul>
  );
}

function Page() {
  const [n, setN] = useState(1);
  return (
    <>
      <Button intent="dashboard" onClick={() => setN((x) => x + 1)}>
        Next page
      </Button>
      <PageTransition transitionKey={String(n)}>
        <h3>Page {n}</h3>
      </PageTransition>
    </>
  );
}

export const Interactions: Story = {
  render: () => (
    <>
      <Section title="Add to cart and cart lines" note="Sample items for the gallery only.">
        <Row>
          <AddToCartButton label="Add to cart" addedLabel="Added" onAdd={fn()} />
        </Row>
        <Cart />
      </Section>
      <Section title="Entrance and page transition">
        <Row>
          <FadeIn>
            <strong>Fades in</strong>
          </FadeIn>
          <FadeIn delay={120}>
            <strong>then this</strong>
          </FadeIn>
          <FadeIn delay={240}>
            <strong>then this</strong>
          </FadeIn>
        </Row>
        <Page />
      </Section>
    </>
  ),
};

export const Splash: Story = {
  render: () => <SplashScreen tagline="Run your restaurant beautifully" />,
};
