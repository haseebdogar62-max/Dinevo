import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Modal,
  NotificationItem,
  Skeleton,
  SkeletonText,
  Spinner,
  SuccessCheck,
  TextField,
  useToast,
  type IllustrationName,
} from '../index';
import { Grid, Row, Section } from './helpers';

const meta: Meta = { title: 'Components/Feedback', parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

function Dialogs() {
  const [m, setM] = useState(false);
  const [c, setC] = useState<null | 'delete' | 'save' | 'warning'>(null);
  const toast = useToast();
  return (
    <>
      <Section title="Modal and confirmation dialogs">
        <Row>
          <Button intent="edit" onClick={() => setM(true)}>
            Open modal
          </Button>
          <Button intent="delete" onClick={() => setC('delete')}>
            Delete…
          </Button>
          <Button intent="save" onClick={() => setC('save')}>
            Save…
          </Button>
          <Button intent="warning" onClick={() => setC('warning')}>
            Warn…
          </Button>
        </Row>
        <Modal
          open={m}
          onClose={() => setM(false)}
          title="Edit branch"
          description="Changes apply to this branch only."
          footer={
            <>
              <Button intent="cancel" onClick={() => setM(false)}>
                Cancel
              </Button>
              <Button intent="save" onClick={() => setM(false)}>
                Save
              </Button>
            </>
          }
        >
          <TextField label="Branch name" defaultValue="Gulberg Branch" />
        </Modal>
        <ConfirmDialog
          open={c === 'delete'}
          intent="delete"
          title="Delete this branch?"
          message="Orders stay in your reports, but staff can no longer sign in to it."
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={() => setC(null)}
          onCancel={() => setC(null)}
        />
        <ConfirmDialog
          open={c === 'save'}
          intent="save"
          title="Save changes?"
          message="Your changes will be applied immediately."
          confirmLabel="Save"
          cancelLabel="Cancel"
          onConfirm={() => setC(null)}
          onCancel={() => setC(null)}
        />
        <ConfirmDialog
          open={c === 'warning'}
          intent="warning"
          title="Suspend this restaurant?"
          message="Its staff and customers will be signed out."
          confirmLabel="Suspend"
          cancelLabel="Cancel"
          onConfirm={() => setC(null)}
          onCancel={() => setC(null)}
        />
      </Section>
      <Section title="Toasts">
        <Row>
          <Button
            intent="save"
            onClick={() =>
              toast({
                tone: 'success',
                title: 'Branch saved',
                description: 'Gulberg Branch was updated.',
              })
            }
          >
            Success
          </Button>
          <Button
            intent="delete"
            onClick={() =>
              toast({
                tone: 'error',
                title: 'Could not save',
                description: 'Check your connection and try again.',
              })
            }
          >
            Error
          </Button>
          <Button
            intent="warning"
            onClick={() => toast({ tone: 'warning', title: 'Almost out of stock' })}
          >
            Warning
          </Button>
          <Button
            intent="dashboard"
            onClick={() => toast({ tone: 'info', title: 'New update available' })}
          >
            Info
          </Button>
        </Row>
      </Section>
    </>
  );
}
export const DialogsAndToasts: Story = { render: () => <Dialogs /> };

const ILLUSTRATIONS: IllustrationName[] = [
  'orders',
  'menu',
  'search',
  'staff',
  'branches',
  'security',
  'error',
  'generic',
];
export const EmptyStates: Story = {
  render: () => (
    <Section
      title="Empty states with original illustrations"
      note="Each one explains the situation and offers the next step."
    >
      <Grid wide>
        {ILLUSTRATIONS.map((i) => (
          <EmptyState
            key={i}
            illustration={i}
            title={`No ${i} yet`}
            description="Nothing here yet. Add the first one to get started."
            action={
              <Button intent="add" onClick={fn()}>
                Add
              </Button>
            }
          />
        ))}
      </Grid>
    </Section>
  ),
};

export const Loading: Story = {
  render: () => (
    <>
      <Section title="Skeleton">
        <div className="story-narrow">
          <Skeleton height={140} />
          <div style={{ height: 16 }} />
          <SkeletonText lines={3} />
        </div>
      </Section>
      <Section title="Spinner and success">
        <Row>
          <Spinner size={32} />
          <SuccessCheck />
        </Row>
      </Section>
      <Section title="Notifications">
        <ul
          className="story-narrow"
          style={{ border: '1px solid var(--cos-border)', borderRadius: 16, overflow: 'hidden' }}
        >
          <NotificationItem
            tone="success"
            unread
            title="Payment verified"
            body="Bank transfer for order #1042 was verified."
            time="2 min"
          />
          <NotificationItem
            tone="warning"
            title="Low stock"
            body="Cooking oil is below the reorder level."
            time="1 h"
          />
        </ul>
      </Section>
    </>
  ),
};
