import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { useState } from 'react';
import { Mail, MapPin, UtensilsCrossed, Truck, Store } from 'lucide-react';
import {
  Checkbox,
  DateField,
  FilterChips,
  OtpInput,
  PasswordField,
  SearchField,
  Select,
  Switch,
  TextArea,
  TextField,
} from '../index';
import { Grid, Section } from './helpers';

const meta: Meta = { title: 'Components/Inputs', parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

function Demo() {
  const [q, setQ] = useState('');
  const [role, setRole] = useState<string | null>('manager');
  const [otp, setOtp] = useState('42');
  const [on, setOn] = useState(true);
  const [chips, setChips] = useState<string[]>(['dine']);
  const [chk, setChk] = useState(true);
  return (
    <>
      <Section title="Text fields">
        <Grid wide>
          <TextField
            label="Email"
            icon={<Mail size={18} />}
            placeholder="owner@restaurant.pk"
            hint="We send invitations here."
          />
          <TextField label="Branch name" required defaultValue="Gulberg Branch" />
          <TextField label="Phone" error="Enter a valid phone number" defaultValue="0300" />
          <TextField label="Address" icon={<MapPin size={18} />} showOptional />
          <PasswordField
            label="Password"
            showLabel="Show password"
            hideLabel="Hide password"
            defaultValue="correct horse"
          />
          <DateField label="Opening date" defaultValue="2026-11-01" />
          <TextArea label="Reason" hint="Visible in the audit log." />
          <TextField label="Disabled" disabled defaultValue="Read only" />
        </Grid>
      </Section>
      <Section title="Search, select, code">
        <Grid wide>
          <SearchField label="Search staff" value={q} onChange={setQ} onSubmit={fn()} />
          <Select
            label="Role"
            value={role}
            onChange={setRole}
            options={[
              { value: 'owner', label: 'Owner' },
              { value: 'manager', label: 'Manager' },
              { value: 'staff', label: 'Staff' },
            ]}
          />
          <OtpInput label="Authenticator code" value={otp} onChange={setOtp} />
        </Grid>
      </Section>
      <Section title="Switches, checkboxes, chips">
        <Grid wide>
          <Switch
            label="Accepting orders"
            description="Customers can order from this branch."
            checked={on}
            onChange={setOn}
          />
          <Checkbox
            label="Orders: read"
            description="See incoming orders"
            checked={chk}
            onChange={setChk}
          />
          <FilterChips
            ariaLabel="Order type"
            value={chips}
            onChange={setChips}
            options={[
              { value: 'dine', label: 'Dine in', icon: <UtensilsCrossed size={14} /> },
              { value: 'delivery', label: 'Delivery', icon: <Truck size={14} /> },
              { value: 'pickup', label: 'Pickup', icon: <Store size={14} /> },
            ]}
          />
        </Grid>
      </Section>
    </>
  );
}
export const Playground: Story = { render: () => <Demo /> };
