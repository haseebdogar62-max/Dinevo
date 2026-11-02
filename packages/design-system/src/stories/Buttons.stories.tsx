import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Download, Pencil, Plus, Printer, Save, Search, Trash2, X } from 'lucide-react';
import { Button, Fab, GradientButton, IconButton } from '../index';
import { Row, Section } from './helpers';

const meta: Meta = { title: 'Components/Buttons', parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

export const ActionButtons: Story = {
  render: () => (
    <Section title="Buttons by action" note="Colour is chosen by the action, never by taste.">
      <Row>
        <Button intent="save" icon={<Save size={18} />} onClick={fn()}>
          Save
        </Button>
        <Button intent="add" icon={<Plus size={18} />} onClick={fn()}>
          Add
        </Button>
        <Button intent="edit" icon={<Pencil size={18} />} onClick={fn()}>
          Edit
        </Button>
        <Button intent="delete" icon={<Trash2 size={18} />} onClick={fn()}>
          Delete
        </Button>
        <Button intent="print" icon={<Printer size={18} />} onClick={fn()}>
          Print
        </Button>
        <Button intent="search" icon={<Search size={18} />} onClick={fn()}>
          Search
        </Button>
        <Button intent="export" icon={<Download size={18} />} onClick={fn()}>
          Export
        </Button>
        <Button intent="cancel" icon={<X size={18} />} onClick={fn()}>
          Cancel
        </Button>
      </Row>
    </Section>
  ),
};

export const States: Story = {
  render: () => (
    <>
      <Section title="Sizes">
        <Row>
          <Button intent="save" size="sm" onClick={fn()}>
            Small
          </Button>
          <Button intent="save" size="md" onClick={fn()}>
            Medium
          </Button>
          <Button intent="save" size="lg" onClick={fn()}>
            Large
          </Button>
        </Row>
      </Section>
      <Section
        title="States"
        note="Default, loading, disabled. Hover, focus and pressed are interactive in the canvas."
      >
        <Row>
          <Button intent="save" onClick={fn()}>
            Default
          </Button>
          <Button intent="save" loading onClick={fn()}>
            Saving
          </Button>
          <Button intent="save" disabled onClick={fn()}>
            Disabled
          </Button>
          <Button intent="delete" loading onClick={fn()}>
            Deleting
          </Button>
        </Row>
      </Section>
    </>
  ),
};

export const Gradient: Story = {
  render: () => (
    <Section title="Gradient and icon buttons">
      <Row>
        <GradientButton gradient="brand" size="lg" onClick={fn()}>
          Sign in
        </GradientButton>
        <GradientButton gradient="ocean" onClick={fn()}>
          Get started
        </GradientButton>
        <GradientButton gradient="sunset" onClick={fn()}>
          Continue
        </GradientButton>
        <GradientButton gradient="royal" loading onClick={fn()}>
          Loading
        </GradientButton>
      </Row>
      <Row>
        <IconButton
          intent="edit"
          variant="solid"
          icon={<Pencil size={20} />}
          label="Edit"
          onClick={fn()}
        />
        <IconButton
          intent="delete"
          variant="solid"
          icon={<Trash2 size={20} />}
          label="Delete"
          onClick={fn()}
        />
        <IconButton intent="add" icon={<Plus size={20} />} label="Add" onClick={fn()} />
        <IconButton intent="cancel" icon={<X size={20} />} label="Close" onClick={fn()} />
      </Row>
      <Fab intent="add" icon={<Plus size={26} />} label="Add order" onClick={fn()} />
    </Section>
  ),
};
