# חיבור @ips/design-tokens ל-Storybook של ui-library

> לספרייה האמיתית (ui-library ב-Storybook 8.6) כבר בוצע החיבור, וההסבר המעודכן נמצא שם ב-`DESIGN_SYSTEM.md`. המדריך הזה מתאר את פרויקט הדוגמה.

המדריך נבדק על Storybook ‏**8.6.19**, הגרסה שיש היום ב-ui-library, ועל Storybook ‏**10.6.7**.

**מה מקבלים בסוף:**
- **מתג Light/Dark** בסרגל הכלים, שמחליף גם את רכיבי MUI וגם את כל ה-`--ips-*`.
- **עמודי Foundations:** ‏Colors, ‏Typography ו-Spacing, עם כל הטוקנים, הערכים בלייט ובדארק, ותצוגה חיה.
- **הגופן Rubik**, כמו ב-Figma.
- **עמוד Components/Overview** עם רכיבי MUI מעוצבים לפי הטוקנים.
- **(רשות) בדיקות צילומי מסך** לכל עמוד, בשני ה-themes.

כל הקבצים שמוזכרים כאן נמצאים בתיקייה הזו (`examples/ui-library`). מעתיקים אותם לפרויקט.

## ההבדלים בין גרסאות Storybook

רק שורות ה-import משתנות:

| | Storybook 8.x | Storybook 9 / 10 |
| --- | --- | --- |
| טיפוס `Preview`, ‏`Meta`, ‏`StoryObj` | `@storybook/react` | `@storybook/react-vite` |
| `addons` (ערוץ) | `@storybook/preview-api` | `storybook/preview-api` |
| `SET_GLOBALS`, ‏`GLOBALS_UPDATED` | `storybook/internal/core-events` | `storybook/internal/core-events` |
| בלוקים ב-MDX (`Meta`, ‏`ColorPalette`, ‏`Typeset`) | `@storybook/blocks` | `@storybook/addon-docs/blocks` |
| ערך התחלתי לסרגל | `initialGlobals` (מ-8.2; לפני כן `globals`) | `initialGlobals` |

הקבצים בתיקייה כתובים ל-Storybook 10. ב-Storybook 8 מחליפים את ה-imports לפי הטבלה. הקוד המלא לגרסה 8 מופיע בשלב 3.

## שלב 1: תלויות

```bash
npm install @ips/design-tokens
npm install -D @fontsource/rubik
```
ב-Storybook 8 בדרך כלל כבר מותקנים `@storybook/addon-essentials` (שכולל docs) ו-`@storybook/blocks`.
ב-10 צריך את `@storybook/addon-docs`.

ב-`tsconfig.json` שבו Storybook משתמש צריך `"jsx": "react-jsx"`. בלי זה, `TokenTable.tsx` נשבר עם השגיאה `React is not defined`.

## שלב 2: ה-theme

אם ב-ui-library כבר יש `createIpsTheme`, מחליפים את התוכן שלו בקובץ `src/theme/createIpsTheme.ts` מהתיקייה הזו.
הקובץ:
- בונה את ה-theme מ-`ipsMuiThemeOptions`, כלומר palette וטיפוגרפיה מ-Figma.
- מוסיף overrides לרכיבים עם טוקנים בלבד: radius של כפתור, שדה, כרטיס ו-Chip, וצבעי גבולות.
- מצהיר על הווריאנטים `display` ו-`label` ב-Typography.

## שלב 3: `.storybook/preview.tsx`

גרסה ל-Storybook 8:

```tsx
import '@ips/design-tokens/css/tokens.css';
import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/600.css';
import '@fontsource/rubik/700.css';
import { useEffect, type ReactNode } from 'react';
import type { Preview, Decorator } from '@storybook/react';
import { addons } from '@storybook/preview-api';
import { GLOBALS_UPDATED, SET_GLOBALS } from 'storybook/internal/core-events';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { createIpsTheme } from '../src/theme/createIpsTheme';

const theme = createIpsTheme({ direction: 'rtl' });

// עמודי MDX לא עוברים דרך decorators, ולכן ה-theme מהסרגל נכתב ישירות על <html>
const applyScheme = (globals?: Record<string, unknown>) => {
  document.documentElement.setAttribute('data-theme', globals?.theme === 'dark' ? 'dark' : 'light');
  document.documentElement.setAttribute('dir', 'rtl');
};
const channel = addons.getChannel();
channel.on(SET_GLOBALS, ({ globals }) => applyScheme(globals));
channel.on(GLOBALS_UPDATED, ({ globals }) => applyScheme(globals));

// מסנכרן את MUI עם הסרגל
function SchemeSync({ scheme, children }: { scheme: 'light' | 'dark'; children: ReactNode }) {
  const { setMode } = useColorScheme();
  useEffect(() => setMode(scheme), [scheme, setMode]);
  return <>{children}</>;
}

const withIpsTheme: Decorator = (Story, context) => (
  <ThemeProvider theme={theme} disableTransitionOnChange>
    <SchemeSync scheme={context.globals.theme === 'dark' ? 'dark' : 'light'}>
      <CssBaseline />
      <Story />
    </SchemeSync>
  </ThemeProvider>
);

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'IPS color scheme',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [withIpsTheme],
  parameters: {
    options: { storySort: { order: ['Foundations', ['Colors', 'Typography', 'Spacing'], 'Components'] } },
  },
};

export default preview;
```

אם ב-preview הקיים כבר יש `ThemeProvider` או decorators, מחליפים רק את ה-`ThemeProvider` ומוסיפים את `SchemeSync`, את `applyScheme` ואת `globalTypes`.

## שלב 4: `.storybook/preview-head.html`

מעתיקים את הקובץ כמו שהוא. הוא צובע גם את עמודי ה-Docs (רקע, טקסט וגופן) לפי ה-theme.
אם כבר יש קובץ כזה, מוסיפים לו את בלוק ה-`<style>`.

## שלב 5: עמודי Foundations

מעתיקים ל-`src/docs/`:

| קובץ | מה הוא מציג |
| --- | --- |
| `TokenTable.tsx` | טבלה חיה לכל קבוצת טוקנים: תצוגה, שם CSS, שם JS, ערך בלייט ובדארק. היא קוראת את `@ips/design-tokens/json/tokens.json`, ולכן מתעדכנת לבד בכל גרסה |
| `Colors.mdx` | semantic, ‏primitives ו-charts, כמו ב-Figma, וטבלאות של כל הצבעים |
| `Typography.mdx` | Rubik בכל הגדלים, ‏`typography.*`, ‏`text-style.*` והסקאלות |
| `Spacing.mdx` | spacing ו-radius |

ב-Storybook 8 מחליפים בשלושת קובצי ה-MDX את השורה:
```diff
- import { Meta, ColorPalette, ColorItem } from '@storybook/addon-docs/blocks';
+ import { Meta, ColorPalette, ColorItem } from '@storybook/blocks';
```

ב-`main.ts` צריך לוודא ש-`stories` כולל גם קובצי MDX:
```ts
stories: ['../src/**/*.mdx', '../src/**/*.stories.@(ts|tsx)'],
```

## שלב 6: stories לרכיבים

אין צורך בשום דבר מיוחד. כל story מקבל את ה-theme מה-decorator, ומתג ה-Light/Dark עובד עליו.
בתוך רכיב משתמשים בטוקנים כמו בכל מקום אחר:

```tsx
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
```
```tsx
// src/components/IpsStatusBadge/IpsStatusBadge.stories.tsx
import type { Meta, StoryObj } from '@storybook/react'; // ב-Storybook 10: '@storybook/react-vite'
import { IpsStatusBadge } from './IpsStatusBadge';

const meta: Meta<typeof IpsStatusBadge> = {
  title: 'Components/IpsStatusBadge',
  component: IpsStatusBadge,
  args: { children: 'ממתין לאישור' },
};
export default meta;
export const Default: StoryObj<typeof IpsStatusBadge> = {};
```

`src/components/Overview.stories.tsx` מהתיקייה הזו הוא עמוד בדיקה מהיר: כפתורים, שדות, Chip, התראות וכרטיס.

## שלב 7 (רשות): בדיקות צילומי מסך

מעתיקים את `playwright.visual.config.ts` ואת `visual/stories.spec.ts`. הבדיקה מצלמת כל story וכל עמוד Docs, בלייט ובדארק.

```bash
npm install -D @playwright/test http-server
npm run build-storybook                       # storybook build -o storybook-static
npm run test:visual -- --update-snapshots        # פעם ראשונה: יוצר את צילומי הבסיס
npm run test:visual                           # מעכשיו: נכשל אם משהו השתנה ויזואלית
```

- **סף רגישות:** ‏`threshold` מוגדר ל-0.05, כדי לתפוס גם שינוי קטן בצבע.
- **איפה מעדכנים צילומי בסיס:** רק בקונטיינר של Playwright שמשמש ב-CI, ‏`mcr.microsoft.com/playwright:v1.65.0-noble`. במחשב אחר הגופנים מצוירים מעט אחרת.

## בדיקה שהכול עובד

1. `npm run storybook`, ואז פותחים את **Foundations/Colors**. הצבעים מופיעים, והטבלה מציגה ערכים בעמודות Light ו-Dark.
2. מחליפים ל-**Dark** בסרגל. גם העמוד וגם הרכיבים מתחלפים.
3. ב-**Foundations/Typography** הטקסט בגופן Rubik.
4. ב-DevTools, על `<html>`, מופיע `data-theme="dark"`, וגם `--ips-color-text-icon-primary` משתנה.

**אם משהו לא עובד:**

| תסמין | סיבה |
| --- | --- |
| צבעים ריקים | `tokens.css` לא נטען ב-preview |
| `React is not defined` | ב-`tsconfig` חסר `"jsx": "react-jsx"` |
| עמודי Docs לא מתחלפים לדארק | `applyScheme` לא נרשם |
| הרכיבים מתחלפים אבל הרקע לא | חסר `preview-head.html` |

**הערה על הדארק:** כרגע הרקע של MUI בדארק בהיר. זו לא בעיה בהגדרה של Storybook, אלא ב-collection ‏theme ב-Figma. הפירוט ב-`packages/design-tokens/FIGMA-REPORT.md`.
