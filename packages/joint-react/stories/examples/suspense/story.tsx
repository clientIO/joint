import type { Meta, StoryObj } from '@storybook/react-vite';
import { getAPILink } from '../../utils/get-api-documentation-link';
import Code from './code';
import codeRaw from './code?raw';

const meta = {
  title: 'Examples/Suspense',
  component: Code,
  tags: ['example'],
  parameters: {
    showcase: {
      description:
        'Keeps the diagram and its edits when a Suspense boundary above the GraphProvider suspends again, e.g. while a presence hook waits for its connection.',
      apiUrl: getAPILink('GraphProvider'),
      canvasHeight: 460,
      code: codeRaw,
    },
  },
} satisfies Meta<typeof Code>;

export default meta;

export type Story = StoryObj<typeof Code>;

export const Default: Story = {};
