// src/components/IpsStatusBadge/IpsStatusBadge.stories.tsx
import type { Meta, StoryObj } from '@storybook/react-vite';
import { IpsStatusBadge } from './IpsStatusBadge';

const meta: Meta<typeof IpsStatusBadge> = {
  title: 'Components/IpsStatusBadge',
  component: IpsStatusBadge,
  args: { children: 'ממתין לאישור' },
};
export default meta;
export const Default: StoryObj<typeof IpsStatusBadge> = {};
