import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { Pencil, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  Chart,
  DataTable,
  EmptyState,
  Pager,
  StatusBadge,
  sortRows,
  type Column,
  type SortState,
} from '../index';
import { Section, SAMPLE_NOTE } from './helpers';

const meta: Meta = { title: 'Components/Data', parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

interface Row {
  id: string;
  name: string;
  role: string;
  status: 'verified' | 'pendingVerification';
}
const ROWS: Row[] = [
  { id: '1', name: 'Ayesha Khan', role: 'Owner', status: 'verified' },
  { id: '2', name: 'Bilal Ahmed', role: 'Manager', status: 'verified' },
  { id: '3', name: 'Hina Raza', role: 'Staff', status: 'pendingVerification' },
];

function TableDemo() {
  const [sort, setSort] = useState<SortState | null>({ key: 'name', dir: 'asc' });
  const columns: Column<Row>[] = [
    { key: 'name', header: 'Name', sortable: true, primary: true, value: (r) => r.name },
    { key: 'role', header: 'Role', sortable: true, value: (r) => r.role },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} size="sm" /> },
  ];
  return (
    <DataTable
      caption="Staff"
      columns={columns}
      rows={sortRows(ROWS, columns, sort)}
      rowKey={(r) => r.id}
      sort={sort}
      onSortChange={setSort}
      empty={<EmptyState illustration="staff" title="No staff yet" />}
      rowActions={() => (
        <>
          <Button intent="edit" size="sm" icon={<Pencil size={16} />} onClick={fn()}>
            Edit
          </Button>
          <Button intent="delete" size="sm" icon={<Trash2 size={16} />} onClick={fn()}>
            Remove
          </Button>
        </>
      )}
    />
  );
}

export const Tables: Story = {
  render: () => (
    <>
      <Section
        title="Data table"
        note={`${SAMPLE_NOTE} Sort by clicking a header. On phones the rows become cards.`}
      >
        <TableDemo />
        <Pager hasPrev={false} hasNext onPrev={fn()} onNext={fn()} summary="Showing 3 of 24" />
      </Section>
      <Section title="Loading and empty">
        <DataTable
          caption="Loading"
          loading
          columns={[
            { key: 'a', header: 'Name' },
            { key: 'b', header: 'Role' },
          ]}
          rows={[]}
          rowKey={() => 'x'}
          empty={null}
        />
        <DataTable
          caption="Empty"
          columns={[{ key: 'a', header: 'Name' }]}
          rows={[]}
          rowKey={() => 'x'}
          empty={
            <EmptyState
              illustration="search"
              title="No results"
              description="Try a different search."
            />
          }
        />
      </Section>
    </>
  ),
};

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DATA = DAYS.map((d, i) => ({
  day: d,
  orders: [32, 45, 38, 61, 74, 96, 82][i]!,
  delivery: [12, 18, 15, 29, 33, 41, 37][i]!,
}));

export const Charts: Story = {
  render: () => (
    <>
      <Section
        title="Area chart"
        note={`${SAMPLE_NOTE} Charts animate on load (800 ms) unless the user asked for reduced motion.`}
      >
        <Card>
          <Chart
            type="area"
            xKey="day"
            data={DATA}
            ariaLabel="Orders this week"
            empty={<EmptyState illustration="orders" title="No data" />}
            series={[
              { key: 'orders', label: 'Orders', color: 'purple' },
              { key: 'delivery', label: 'Delivery', color: 'teal' },
            ]}
          />
        </Card>
      </Section>
      <Section title="Bar and line">
        <Card>
          <Chart
            type="bar"
            xKey="day"
            data={DATA}
            ariaLabel="Orders by day"
            height={220}
            empty={null}
            series={[{ key: 'orders', label: 'Orders', color: 'blue' }]}
          />
        </Card>
        <Card>
          <Chart
            type="line"
            xKey="day"
            data={DATA}
            ariaLabel="Delivery trend"
            height={220}
            empty={null}
            series={[{ key: 'delivery', label: 'Delivery', color: 'orange' }]}
          />
        </Card>
      </Section>
      <Section title="No data">
        <Card>
          <Chart
            type="area"
            xKey="day"
            data={[]}
            ariaLabel="Orders"
            series={[{ key: 'orders', label: 'Orders', color: 'purple' }]}
            empty={
              <EmptyState
                illustration="orders"
                title="No orders yet"
                description="The chart appears after the first order."
              />
            }
          />
        </Card>
      </Section>
    </>
  ),
};
