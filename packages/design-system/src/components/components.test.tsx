'use client';

import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Button,
  Checkbox,
  Column,
  ConfirmDialog,
  DataTable,
  EmptyState,
  FilterChips,
  GradientButton,
  IconButton,
  LanguageToggle,
  Modal,
  OtpInput,
  OrderTimeline,
  Select,
  StatCard,
  StatusBadge,
  Switch,
  Tabs,
  TextField,
  ThemeProvider,
  ToastProvider,
  sortRows,
  useToast,
} from '../index';

async function a11y(container: HTMLElement) {
  const res = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return res.violations.map((v) => `${v.id}: ${v.help}`);
}

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.removeAttribute('dir');
  document.documentElement.removeAttribute('data-theme');
});

describe('Button', () => {
  it('requires an intent and exposes it for styling', () => {
    render(
      <Button intent="delete" onClick={() => undefined}>
        Delete
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute('data-intent', 'delete');
  });

  it('calls its handler on click', async () => {
    const onClick = vi.fn();
    render(
      <Button intent="save" onClick={onClick}>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not fire while disabled or loading, and announces busy', async () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button intent="save" onClick={onClick} disabled>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    rerender(
      <Button intent="save" onClick={onClick} loading>
        Save
      </Button>,
    );
    const b = screen.getByRole('button', { name: 'Save' });
    await userEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
    expect(b).toHaveAttribute('aria-busy', 'true');
  });

  it('renders a link when given an href and blocks it while disabled', async () => {
    const { rerender } = render(
      <Button intent="dashboard" href="/dash">
        Go
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Go' })).toHaveAttribute('href', '/dash');
    rerender(
      <Button intent="dashboard" href="/dash" disabled>
        Go
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Go' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('submits forms when type is submit', async () => {
    const onSubmit = vi.fn((e) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button intent="save" type="submit">
          Send
        </Button>
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('refuses to compile a dead or colourless button', () => {
    // These lines are checked by `tsc` (pnpm typecheck): removing the directive makes the build fail.
    // @ts-expect-error a button needs an action
    const dead = <Button intent="save">Dead</Button>;
    // @ts-expect-error a button needs an intent
    const colourless = <Button onClick={() => undefined}>Colourless</Button>;
    expect(dead).toBeTruthy();
    expect(colourless).toBeTruthy();
  });

  it('gradient buttons carry the gradient name, not an intent', () => {
    render(
      <GradientButton gradient="brand" onClick={() => undefined}>
        Sign in
      </GradientButton>,
    );
    const b = screen.getByRole('button', { name: 'Sign in' });
    expect(b).toHaveAttribute('data-gradient', 'brand');
    expect(b).not.toHaveAttribute('data-intent');
  });

  it('icon buttons have an accessible name', () => {
    render(
      <IconButton intent="delete" icon={<svg />} label="Delete order" onClick={() => undefined} />,
    );
    expect(screen.getByRole('button', { name: 'Delete order' })).toBeInTheDocument();
  });
});

describe('Modal and ConfirmDialog', () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button intent="add" onClick={() => setOpen(true)}>
          Open
        </Button>
        <Modal
          open={open}
          onClose={() => setOpen(false)}
          title="Edit item"
          footer={
            <Button intent="save" onClick={() => setOpen(false)}>
              Save
            </Button>
          }
        >
          <TextField label="Name" />
        </Modal>
      </>
    );
  }

  it('is a labelled modal dialog, moves focus in, closes on Escape and returns focus', async () => {
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await userEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Edit item' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('keeps Tab inside the dialog', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = screen.getByRole('dialog');
    for (let i = 0; i < 6; i += 1) {
      await userEvent.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
  });

  it('confirm dialog uses the action colour on the confirm button', async () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        intent="delete"
        title="Delete branch"
        message="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={onConfirm}
        onCancel={() => undefined}
      />,
    );
    const confirm = screen.getByRole('button', { name: 'Delete' });
    expect(confirm).toHaveAttribute('data-intent', 'delete');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveAttribute('data-intent', 'cancel');
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalled();
  });

  it('has no axe violations', async () => {
    render(
      <ConfirmDialog
        open
        intent="delete"
        title="Delete"
        message="Sure?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={() => undefined}
        onCancel={() => undefined}
      />,
    );
    expect(await a11y(document.body)).toEqual([]);
  });
});

describe('Toast', () => {
  function Fire({ tone }: { tone: 'error' | 'success' }) {
    const toast = useToast();
    return (
      <Button
        intent="save"
        onClick={() => toast({ tone, title: 'Saved branch', description: 'Branch updated' })}
      >
        Fire
      </Button>
    );
  }
  it('announces errors as alerts and others as status, then dismisses itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <ToastProvider>
        <Fire tone="success" />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Fire' }));
    expect(screen.getByRole('status')).toHaveTextContent('Saved branch');
    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByText('Saved branch')).not.toBeInTheDocument();
  });
  it('uses role=alert for errors', async () => {
    render(
      <ToastProvider>
        <Fire tone="error" />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Fire' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Saved branch');
  });
});

describe('Select', () => {
  const options = [
    { value: 'a', label: 'Apple' },
    { value: 'b', label: 'Banana' },
    { value: 'c', label: 'Cherry' },
  ];
  function Harness({ onChange }: { onChange: (v: string) => void }) {
    const [v, setV] = useState<string | null>(null);
    return (
      <Select
        label="Fruit"
        options={options}
        value={v}
        onChange={(x) => {
          setV(x);
          onChange(x);
        }}
      />
    );
  }
  it('opens with the keyboard, moves with arrows and selects with Enter', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const box = screen.getByRole('combobox', { name: /Fruit/ });
    box.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(box).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith('b');
    expect(box).toHaveTextContent('Banana');
  });
  it('supports type-ahead and Escape', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const box = screen.getByRole('combobox');
    box.focus();
    await userEvent.keyboard('c');
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('c');
    await userEvent.keyboard('{ArrowDown}{Escape}');
    expect(box).toHaveAttribute('aria-expanded', 'false');
  });
  it('selects with the mouse', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(screen.getByRole('option', { name: 'Cherry' }));
    expect(onChange).toHaveBeenCalledWith('c');
  });
});

describe('OtpInput', () => {
  function Harness({ onComplete }: { onComplete: (v: string) => void }) {
    const [v, setV] = useState('');
    return <OtpInput label="Code" value={v} onChange={setV} onComplete={onComplete} />;
  }
  it('types digits, moves focus and completes', async () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);
    const cells = screen.getAllByRole('textbox');
    expect(cells).toHaveLength(6);
    await userEvent.click(cells[0]!);
    await userEvent.keyboard('123456');
    expect(onComplete).toHaveBeenCalledWith('123456');
  });
  it('ignores letters and handles paste and backspace', async () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);
    const cells = screen.getAllByRole('textbox');
    await userEvent.click(cells[0]!);
    await userEvent.keyboard('ab1');
    expect(cells[0]).toHaveValue('1');
    // Pasting a whole code replaces what was typed (the usual one-time-code behaviour).
    await userEvent.paste('234567');
    expect(onComplete).toHaveBeenCalledWith('234567');
    expect(
      screen
        .getAllByRole('textbox')
        .map((c) => (c as HTMLInputElement).value)
        .join(''),
    ).toBe('234567');
    await userEvent.keyboard('{Backspace}');
    expect(screen.getAllByRole('textbox')[5]).toHaveValue('');
  });
  it('gives every cell an accessible name', () => {
    render(<Harness onComplete={() => undefined} />);
    expect(screen.getByRole('textbox', { name: 'Digit 3 of 6' })).toBeInTheDocument();
  });
});

describe('DataTable', () => {
  interface Row {
    id: string;
    name: string;
    qty: number;
  }
  const columns: Column<Row>[] = [
    { key: 'name', header: 'Name', sortable: true, primary: true, value: (r) => r.name },
    { key: 'qty', header: 'Qty', sortable: true, align: 'end', value: (r) => r.qty },
  ];
  const rows: Row[] = [
    { id: '1', name: 'Zinger', qty: 3 },
    { id: '2', name: 'Burger', qty: 10 },
  ];

  it('cycles sort asc, desc, none and reports aria-sort', async () => {
    const onSort = vi.fn();
    const { rerender } = render(
      <DataTable
        caption="Items"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        sort={null}
        onSortChange={onSort}
        empty={<p>none</p>}
      />,
    );
    const table = screen.getByRole('table', { name: 'Items' });
    await userEvent.click(within(table).getByRole('button', { name: /Name/ }));
    expect(onSort).toHaveBeenLastCalledWith({ key: 'name', dir: 'asc' });
    rerender(
      <DataTable
        caption="Items"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        sort={{ key: 'name', dir: 'asc' }}
        onSortChange={onSort}
        empty={<p>none</p>}
      />,
    );
    expect(
      within(screen.getByRole('table')).getByRole('columnheader', { name: /Name/ }),
    ).toHaveAttribute('aria-sort', 'ascending');
    await userEvent.click(within(screen.getByRole('table')).getByRole('button', { name: /Name/ }));
    expect(onSort).toHaveBeenLastCalledWith({ key: 'name', dir: 'desc' });
  });

  it('renders the same rows as a table and as mobile cards', () => {
    render(
      <DataTable
        caption="Items"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        empty={<p>none</p>}
      />,
    );
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3);
    expect(screen.getByRole('list', { name: 'Items' }).children).toHaveLength(2);
  });

  it('shows the designed empty state instead of an empty table, and skeleton rows while loading', () => {
    const { rerender } = render(
      <DataTable
        caption="Items"
        columns={columns}
        rows={[]}
        rowKey={(r) => r.id}
        empty={<EmptyState title="No items yet" />}
      />,
    );
    expect(screen.getByText('No items yet')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    rerender(
      <DataTable
        caption="Items"
        columns={columns}
        rows={[]}
        rowKey={(r) => r.id}
        loading
        empty={<p>none</p>}
      />,
    );
    expect(screen.getByRole('table', { hidden: true })).toBeInTheDocument();
  });

  it('sortRows sorts numbers numerically and keeps nulls last', () => {
    const cols: Column<{ n: number | null }>[] = [{ key: 'n', header: 'N', value: (r) => r.n }];
    const sorted = sortRows([{ n: 10 }, { n: null }, { n: 2 }], cols, { key: 'n', dir: 'asc' });
    expect(sorted.map((r) => r.n)).toEqual([2, 10, null]);
    expect(
      sortRows([{ n: 10 }, { n: 2 }], cols, { key: 'n', dir: 'desc' }).map((r) => r.n),
    ).toEqual([10, 2]);
  });
});

describe('StatCard', () => {
  it('shows a dash and the hint, never a made-up number, when there is no data', () => {
    render(
      <StatCard label="Orders" value={null} hint="No orders yet" icon={<svg />} module="orders" />,
    );
    expect(screen.getAllByText('No orders yet').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
  it('shows the final number immediately under reduced motion', () => {
    window.matchMedia = ((q: string) =>
      ({
        matches: q.includes('reduce'),
        media: q,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList) as typeof window.matchMedia;
    render(<StatCard label="Orders" value={1250} icon={<svg />} module="orders" />);
    expect(screen.getAllByText('1,250').length).toBeGreaterThanOrEqual(1);
  });
});

describe('StatusBadge and timeline', () => {
  it('shows an icon and the text label, in Urdu when the locale is Urdu', () => {
    const { container } = render(
      <ThemeProvider initialLocale="ur" manageDocument={false}>
        <StatusBadge status="preparing" />
      </ThemeProvider>,
    );
    expect(screen.getByText('تیاری میں')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeInTheDocument();
  });
  it('marks the current step', () => {
    render(
      <OrderTimeline
        ariaLabel="Order progress"
        steps={['placed', 'accepted', 'preparing', 'ready']}
        current="accepted"
      />,
    );
    const items = within(screen.getByRole('list', { name: 'Order progress' })).getAllByRole(
      'listitem',
    );
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).toHaveAttribute('data-state', 'done');
    expect(items[3]).toHaveAttribute('data-state', 'todo');
  });
});

describe('Tabs, Switch, Chips, Checkbox, TextField', () => {
  it('tabs move with arrow keys and mirror in RTL', async () => {
    function H({ dir }: { dir: 'en' | 'ur' }) {
      const [v, setV] = useState('a');
      return (
        <ThemeProvider initialLocale={dir} manageDocument={false}>
          <Tabs
            ariaLabel="Sections"
            value={v}
            onChange={setV}
            tabs={[
              { key: 'a', label: 'One' },
              { key: 'b', label: 'Two' },
              { key: 'c', label: 'Three' },
            ]}
          />
        </ThemeProvider>
      );
    }
    const { unmount } = render(<H dir="en" />);
    screen.getByRole('tab', { name: 'One' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true');
    unmount();
    render(<H dir="ur" />);
    screen.getByRole('tab', { name: 'One' }).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true');
  });

  it('switch toggles and exposes its state', async () => {
    function H() {
      const [on, setOn] = useState(false);
      return <Switch label="Accepting orders" checked={on} onChange={setOn} />;
    }
    render(<H />);
    const sw = screen.getByRole('switch', { name: 'Accepting orders' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
  });

  it('filter chips report pressed state', async () => {
    function H() {
      const [v, setV] = useState<string[]>([]);
      return (
        <FilterChips
          ariaLabel="Status"
          value={v}
          onChange={setV}
          options={[
            { value: 'a', label: 'Open' },
            { value: 'b', label: 'Closed' },
          ]}
        />
      );
    }
    render(<H />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('button', { name: 'Open' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Closed' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('checkbox reports changes', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Orders: read" onChange={onChange} />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Orders: read' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('text field links label, hint and error and marks invalid', () => {
    render(<TextField label="Email" error="Enter a valid email" required />);
    const input = screen.getByLabelText(/Email/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter a valid email');
    expect(input).toBeRequired();
  });

  it('forms have no axe violations', async () => {
    const { container } = render(
      <form>
        <TextField label="Email" hint="We never share it" />
        <Switch label="Notify me" checked={false} onChange={() => undefined} />
        <Select
          label="Role"
          options={[{ value: 'a', label: 'Owner' }]}
          value={null}
          onChange={() => undefined}
        />
        <OtpInput label="Code" value="" onChange={() => undefined} />
      </form>,
    );
    expect(await a11y(container)).toEqual([]);
  });
});

describe('ThemeProvider', () => {
  it('sets theme, language and direction on the document and stores the choice', () => {
    function H() {
      return (
        <ThemeProvider initialTheme="dark" initialLocale="ur">
          <span>x</span>
        </ThemeProvider>
      );
    }
    render(<H />);
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(document.documentElement).toHaveAttribute('lang', 'ur');
  });
});

describe('accessible names and keyboard reach (found by the visual gate)', () => {
  it('LanguageToggle: the visible text is part of the accessible name (WCAG 2.5.3)', () => {
    const { rerender } = render(
      <ThemeProvider initialLocale="ur">
        <LanguageToggle />
      </ThemeProvider>,
    );
    let btn = screen.getByRole('button');
    expect(btn.getAttribute('aria-label')).toContain(btn.textContent?.trim() ?? '');
    expect(btn.textContent).toContain('English');
    rerender(
      <ThemeProvider initialLocale="en">
        <LanguageToggle />
      </ThemeProvider>,
    );
    btn = screen.getByRole('button');
    expect(btn.getAttribute('aria-label')).toContain(btn.textContent?.trim() ?? '');
  });

  it('DataTable: the horizontally scrollable area is a labelled, focusable region', () => {
    render(
      <DataTable
        caption="Items"
        columns={[
          {
            key: 'name',
            header: 'Name',
            primary: true,
            render: (r: { id: string; name: string }) => r.name,
          },
        ]}
        rows={[{ id: '1', name: 'A' }]}
        rowKey={(r) => r.id}
        empty={<p>none</p>}
      />,
    );
    const region = screen.getByRole('region', { name: 'Items' });
    expect(region).toHaveAttribute('tabindex', '0');
  });
});
