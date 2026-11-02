import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import {
  INTENTS,
  STATUSES,
  WHITE,
  animations,
  contrastRatio,
  durations,
  gradients,
  intents,
  palette,
} from '@cafeos/design-tokens';
import { Button, GradientButton, StatusBadge, useTheme } from '../index';
import { Grid, Row, Section } from './helpers';

const meta: Meta = { title: 'Foundations', parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

export const Colours: Story = {
  render: () => (
    <>
      <Section
        title="Brand palette"
        note="Vivid colours are used for icons, accents, charts and large decorative areas. Small text never sits on a colour that fails 4.5:1."
      >
        <Grid>
          {Object.entries(palette).map(([name, hex]) => (
            <div key={name} className="story-swatch">
              <div className="story-swatch__chip" style={{ background: `var(--cos-${name})` }} />
              <strong>{name}</strong>
              <code>{hex}</code>
              <code>
                white {contrastRatio(WHITE, hex).toFixed(2)} · dark{' '}
                {contrastRatio(palette.dark, hex).toFixed(2)}
              </code>
            </div>
          ))}
        </Grid>
      </Section>
      <Section
        title="Action colours"
        note="Every button has an intent. The same action has the same colour in all five apps."
      >
        <Grid>
          {INTENTS.map((i) => (
            <div key={i} className="story-intent">
              <Button intent={i} onClick={fn()}>
                {i[0]!.toUpperCase() + i.slice(1)}
              </Button>
              <code className="story-note">
                {intents[i].fill} · label {intents[i].label} ·{' '}
                {contrastRatio(intents[i].label, intents[i].fill).toFixed(2)}:1
              </code>
            </div>
          ))}
        </Grid>
      </Section>
      <Section
        title="Gradient buttons"
        note="For entry points that have no action colour. Every point along the gradient passes 4.5:1 with its label."
      >
        <Row>
          {Object.keys(gradients).map((g) => (
            <GradientButton key={g} gradient={g as keyof typeof gradients} onClick={fn()}>
              {g}
            </GradientButton>
          ))}
        </Row>
      </Section>
      <Section title="Status colours" note="Always an icon and a text label, never colour alone.">
        <Row>
          {STATUSES.map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </Row>
      </Section>
    </>
  ),
};

function TypeScaleDemo() {
  const { locale } = useTheme();
  const sample = locale === 'ur' ? 'آرڈر موصول ہو گیا ہے' : 'The quick brown fox orders biryani';
  return (
    <Section
      title="Typography"
      note="Plus Jakarta Sans for Latin, Noto Nastaliq Urdu for Urdu. Both are bundled locally."
    >
      <div style={{ display: 'grid', gap: 8 }}>
        {[48, 36, 30, 24, 20, 18, 16, 14, 12].map((px) => (
          <div key={px} style={{ fontSize: px, fontWeight: px > 20 ? 800 : 500 }}>
            <span className="story-note" style={{ fontSize: 12, marginInlineEnd: 12 }}>
              {px}px
            </span>
            {sample}
          </div>
        ))}
      </div>
    </Section>
  );
}
export const Typography: Story = { render: () => <TypeScaleDemo /> };

export const Motion: Story = {
  render: () => (
    <Section
      title="The 21 animations"
      note="Ordinary interactions stay within 150 to 300 ms. Reduced motion replaces movement with a short fade, a jump, or a static state."
    >
      <table className="story-motion">
        <thead>
          <tr>
            <th>Animation</th>
            <th>Duration</th>
            <th>Easing</th>
            <th>Reduced motion</th>
          </tr>
        </thead>
        <tbody>
          {animations.map((a) => (
            <tr key={a.id}>
              <td>{a.id}</td>
              <td>{durations[a.duration]} ms</td>
              <td>{a.easing}</td>
              <td>{a.reduced}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  ),
};
