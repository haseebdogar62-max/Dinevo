import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Banknote, ChefHat, ShoppingBag, Users } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  GlassCard,
  GradientHeader,
  OrderTimeline,
  ProgressBar,
  StatCard,
  StatusBadge,
} from '../index';
import { Grid, Section, SAMPLE_NOTE } from './helpers';

const meta: Meta = { title: 'Components/Surfaces', parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

export const Cards: Story = {
  render: () => (
    <>
      <Section title="Gradient header with glass cards" note={SAMPLE_NOTE}>
        <GradientHeader
          title="Good evening, Ayesha"
          subtitle="Here is how your restaurant is doing today."
          actions={
            <Button intent="add" onClick={fn()}>
              New order
            </Button>
          }
        >
          <Grid>
            <GlassCard>
              <strong>Open branches</strong>
              <div style={{ fontSize: 28, fontWeight: 800 }}>3</div>
            </GlassCard>
            <GlassCard>
              <strong>Staff on shift</strong>
              <div style={{ fontSize: 28, fontWeight: 800 }}>12</div>
            </GlassCard>
          </Grid>
        </GradientHeader>
      </Section>
      <Section
        title="Dashboard cards"
        note={`${SAMPLE_NOTE} The third card shows the no-data state: a dash and a hint, never an invented number.`}
      >
        <Grid>
          <StatCard
            label="Orders today"
            value={1250}
            icon={<ShoppingBag size={22} />}
            module="orders"
            trend={{ value: 12.5, label: 'vs yesterday' }}
          />
          <StatCard
            label="Revenue"
            value="Rs 84,300"
            icon={<Banknote size={22} />}
            module="expenses"
            trend={{ value: -3, label: 'vs yesterday' }}
          />
          <StatCard
            label="Staff"
            value={null}
            hint="No staff added yet"
            icon={<Users size={22} />}
            module="staff"
          />
          <StatCard
            label="Menu items"
            value={0}
            loading
            icon={<ChefHat size={22} />}
            module="menu"
          />
        </Grid>
      </Section>
      <Section title="Content cards">
        <Grid>
          <Card>
            <strong>Static card</strong>
            <p className="story-note">Used for grouped content.</p>
          </Card>
          <Card interactive tabIndex={0}>
            <strong>Interactive card</strong>
            <p className="story-note">Lifts on hover (220 ms).</p>
          </Card>
        </Grid>
      </Section>
    </>
  ),
};

export const StatusAndProgress: Story = {
  render: () => (
    <>
      <Section title="Order timeline">
        <Card>
          <OrderTimeline
            ariaLabel="Order progress"
            steps={['placed', 'accepted', 'preparing', 'ready', 'completed']}
            current="preparing"
            times={{ placed: '12:01', accepted: '12:03' }}
          />
        </Card>
      </Section>
      <Section title="Progress">
        <Card className="story-narrow">
          <ProgressBar label="Menu setup" value={65} />
        </Card>
        <Card className="story-narrow">
          <ProgressBar label="Ocean" gradient="ocean" value={30} />
        </Card>
      </Section>
      <Section title="Badges">
        <div className="story-row">
          <StatusBadge status="pendingVerification" />
          <StatusBadge status="verified" size="sm" />
        </div>
      </Section>
      <Section title="Empty state">
        <Card>
          <EmptyState
            illustration="orders"
            title="No orders yet"
            description="New orders will appear here the moment a customer places one."
            action={
              <Button intent="add" onClick={fn()}>
                Create test order
              </Button>
            }
          />
        </Card>
      </Section>
    </>
  ),
};
