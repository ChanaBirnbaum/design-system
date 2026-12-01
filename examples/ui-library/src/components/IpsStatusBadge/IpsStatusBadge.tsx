// src/components/IpsStatusBadge/IpsStatusBadge.tsx
import { styled } from '@mui/material/styles';
import { paletteStatusPendingBase, paletteStatusPendingSubtle, radiusChip, spacing1, spacing2, textStyleB12Medium } from '@ips/design-tokens';

export const IpsStatusBadge = styled('span')({
  ...textStyleB12Medium,
  color: paletteStatusPendingBase,
  background: paletteStatusPendingSubtle,
  borderRadius: radiusChip,
  paddingInline: spacing2,
  paddingBlock: spacing1,
});
