import type { Meta, StoryObj } from '@storybook/react-vite';
import { Alert, Button, Card, CardContent, Chip, Stack, TextField, Typography } from '@mui/material';

/** MUI components themed only by @ips/design-tokens (Figma values). Switch Light/Dark in the toolbar. */
function Overview() {
  return (
    <Stack spacing={3} sx={{ p: 3, bgcolor: 'background.default', minHeight: '100vh' }}>
      <Typography variant="h1">כותרת H1</Typography>
      <Typography variant="h3">כותרת H3</Typography>
      <Typography variant="body1">טקסט גוף (body-lg) — מערכת עיצוב IPS.</Typography>
      <Typography variant="body2" color="text.secondary">טקסט משני (body)</Typography>
      <Stack direction="row" spacing={2}>
        <Button variant="contained">ראשי</Button>
        <Button variant="contained" color="secondary">משני</Button>
        <Button variant="outlined">מתאר</Button>
        <Button variant="text">טקסט</Button>
        <Button variant="contained" disabled>מושבת</Button>
      </Stack>
      <Stack direction="row" spacing={2}>
        <TextField label="שם" defaultValue="ישראל ישראלי" />
        <TextField label="שגיאה" error helperText="שדה חובה" />
        <TextField label="מושבת" disabled />
      </Stack>
      <Stack direction="row" spacing={1}>
        <Chip label="ברירת מחדל" />
        <Chip label="ראשי" color="primary" />
        <Chip label="הצלחה" color="success" />
        <Chip label="שגיאה" color="error" />
      </Stack>
      <Stack spacing={1}>
        <Alert severity="success">הפעולה הצליחה</Alert>
        <Alert severity="warning">שימו לב</Alert>
        <Alert severity="error">אירעה שגיאה</Alert>
        <Alert severity="info">מידע</Alert>
      </Stack>
      <Card variant="outlined" sx={{ maxWidth: 360 }}>
        <CardContent>
          <Typography variant="subtitle1">כרטיס</Typography>
          <Typography variant="body2" color="text.secondary">background.paper עם radius-card</Typography>
        </CardContent>
      </Card>
    </Stack>
  );
}

const meta: Meta<typeof Overview> = { title: 'Components/Overview', component: Overview, parameters: { layout: 'fullscreen' } };
export default meta;
export const Default: StoryObj<typeof Overview> = {};
