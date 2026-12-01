# @ips/design-tokens

מקור האמת היחיד בקוד לכל ערך עיצובי בארגון: צבעים, צבעי גרפים, טיפוגרפיה, רווחים ו-radius.
הערכים ההתחלתיים נלקחו מה-Variables, מה-Text Styles ומהפקדים בקובץ ה-Figma ‏**Design-System**. מאז הם מתוחזקים כאן, בקוד ([CONTRIBUTING.md](CONTRIBUTING.md)).
החבילה לא תלויה ב-React או ב-MUI בזמן ריצה, ועובדת עם CSS רגיל, SCSS, Tailwind, Emotion ו-MUI.

- [התקנה](#התקנה)
- [התחלה מהירה (3 שלבים)](#התחלה-מהירה-3-שלבים)
- [איזה טוקן לבחור](#איזה-טוקן-לבחור)
- [דוגמאות מימוש לפי סוג פרויקט](#דוגמאות-מימוש-לפי-סוג-פרויקט)
- [Dark mode](#dark-mode)
- [אכיפה](#אכיפה)
- [הוספה ושינוי של טוקנים](#הוספה-ושינוי-של-טוקנים)
- [גרסאות](#גרסאות)
- [Storybook](#storybook)
- [שאלות נפוצות](#שאלות-נפוצות)

## התקנה

```bash
npm install @ips/design-tokens      # או npm i / yarn add
```

החבילה מגיעה מה-npm הארגוני שכבר מוגדר במחשב (`npm config get registry`).
לפני הפרסום אפשר להתקין מקובץ: `npm install ./ips-design-tokens-1.0.0.tgz`.

## התחלה מהירה (3 שלבים)

**1. לטעון את ה-CSS ואת הגופן, פעם אחת בלבד, בקובץ הכניסה של האפליקציה (לא בכל רכיב):**

```ts
import '@ips/design-tokens/css/tokens.css';
// הגופן מ-Figma הוא Rubik. החבילה לא כוללת קבצי גופן: טוענים אותו מ-@fontsource/rubik או מה-CDN הפנימי
import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/600.css';
import '@fontsource/rubik/700.css';
```

**2. להשתמש בטוקנים במקום ערכים קשיחים:**

```css
.card { color: var(--ips-color-text-icon-primary); padding: var(--ips-spacing-4); }
```

**3. להחליף theme עם `data-theme` על `<html>`:**

```ts
import { setColorScheme } from '@ips/design-tokens/runtime';
setColorScheme('dark'); // <html data-theme="dark">
```

## איזה טוקן לבחור

| קבוצה | Collection ב-Figma | דוגמה | מתי |
| --- | --- | --- | --- |
| `color.*` | semantic | `--ips-color-text-icon-primary` | **ברירת המחדל** לטקסט, רקע, גבולות ומשוב |
| `theme.*` | theme | `--ips-theme-primary-main` | הפלטה של MUI. בדרך כלל ניגשים אליה דרך `theme.palette` |
| `palette.*` | primitives | `--ips-palette-status-pending-base` | רק כשאין טוקן סמנטי: סטטוסים, אייקוני פעולה |
| `chart.*` | charts | `--ips-chart-categorical-cat-1` | גרפים |
| `spacing.*` | spacing | `--ips-spacing-4` (16px) | margin, padding, gap. ביחידות rem |
| `radius.*` | radius | `--ips-radius-card` (12px) | פינות. ב-px |
| `typography.*` | typography › `styles/*` | `--ips-typography-h1` | סגנונות טקסט מלאים |
| `text-style.*` | Text Styles | `--ips-text-style-b14-regular` | כשהעיצוב משתמש ב-Text Style |
| `font-size.*`, `font-weight.*`, `line-height.*`, `letter-spacing.*` | typography | `--ips-font-size-base` | ערך בודד |
| `font-family.base` | (מה-Text Styles) | `Rubik, Heebo, Inter, sans-serif` | |
| `button.*`, `field.*`, `checkbox.*` … | הפקדים ב-Figma | `--ips-button-primary-bg` | המראה של כל פקד: גדלים, ריפודים, צבעים לכל מצב. ui-library בונה מהם את ה-theme |
| `elevation.*` | (הרשימה הנפתחת) | `--ips-elevation-overlay` | צללים |

**כל שם קיים בכמה צורות:**

| צורה | דוגמה |
| --- | --- |
| CSS | `var(--ips-color-brand-primary)` |
| JS / TS | `colorBrandPrimary`, ‏`vars.color.brand.primary`, ‏`cssVar('color-brand-primary')` |
| SCSS | `t.$ips-color-brand-primary` |
| Tailwind | `bg-brand-primary` |

**איך שם ב-Figma הופך לשם בקוד** (בייבוא הראשוני):
- כל collection הופך לקבוצה ראשית (הטבלה למעלה).
- `/` הופך לנקודה, ו-camelCase הופך ל-kebab-case: `contrastText` ← `contrast-text`.
- מקטע שחוזר על שם ההורה מאבד את הקידומת: `brand/brand-primary` ← `--ips-color-brand-primary`.

ב-Dev Mode של Figma רואים את השם המקורי, ובקוד מחפשים את החלק האחרון שלו.

**עדיין אין:** breakpoints, ‏z-index ומשכי אנימציה. כרגע MUI ו-Tailwind משתמשים בברירות המחדל שלהם, ואפשר להוסיף אותם (ראו [CONTRIBUTING.md](CONTRIBUTING.md)).

## דוגמאות מימוש לפי סוג פרויקט

### אפליקציית React + MUI v7

```tsx
// src/main.tsx
import '@ips/design-tokens/css/tokens.css';
import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/600.css';
import '@fontsource/rubik/700.css';
import { createRoot } from 'react-dom/client';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { ipsMuiThemeOptions } from '@ips/design-tokens/mui';
import { App } from './App';

// בפרויקטים שמשתמשים ב-ui-library: createIpsTheme() במקום createTheme (מוסיף RTL ו-overrides לרכיבים)
const theme = createTheme({ ...ipsMuiThemeOptions, direction: 'rtl' });

createRoot(document.getElementById('root')!).render(
  <ThemeProvider theme={theme} modeStorageKey="ips-color-scheme">
    <CssBaseline />
    <App />
  </ThemeProvider>,
);
```

```tsx
// src/App.tsx
import { Box, Button, Typography } from '@mui/material';
import { useColorScheme } from '@mui/material/styles';
import { colorBorderDefault, radiusCard, paletteStatusPendingBase } from '@ips/design-tokens';

export function App() {
  const { mode, setMode } = useColorScheme(); // מחליף גם את data-theme על <html>, כך שכל ה---ips-* מתחלפים
  return (
    <Box sx={{ p: 3, bgcolor: 'background.default', minHeight: '100vh' }}>
      <Typography variant="h1">כותרת</Typography>
      <Typography variant="body2" color="text.secondary">טקסט משני</Typography>

      {/* palette של MUI (מה-collection theme) */}
      <Button variant="contained" color="primary">שמירה</Button>

      {/* טוקן ישיר, כשאין מקבילה ב-palette של MUI */}
      <Box sx={{ border: `1px solid ${colorBorderDefault}`, borderRadius: radiusCard, p: 2, color: paletteStatusPendingBase }}>
        ממתין לאישור
      </Box>

      <Button onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>החלפת theme</Button>
    </Box>
  );
}
```

**מה יש ב-theme של MUI:**
- `palette`: מה-collection ‏theme ב-Figma (primary, ‏secondary, ‏error, ‏warning, ‏success, ‏info, ‏text, ‏background, ‏grey, ‏action, ‏divider).
- `typography`:
  - h1–h4, ‏subtitle1–2, ‏caption, ‏overline, ‏button (בלי uppercase)
  - `body1` = ‏body-lg (16px)
  - `body2` = ‏body (14px)
  - `display` ו-`label` כוריאנטים נוספים. ה-module augmentation שלהם נמצא ב-`createIpsTheme.ts` ב-ui-library.
- `shape.borderRadius` = ‏radius-base (8)
- `spacing(1)` = ‏spacing-base (8px)

**ב-`sx`:**
- מספרים כמו `p: 2` הם מכפלות של spacing ו-radius ב-MUI, ולכן הם מותרים.
- מחרוזות כמו `'13px'` נחסמות ב-ESLint.

### ui-library (רכיבי Ips*)

```ts
import { createIpsTheme } from '@ips/ui-library';
const theme = createIpsTheme({ direction: 'rtl' });
```
`createIpsTheme` עוטף את `ipsMuiThemeOptions` ומוסיף overrides לרכיבים, למשל radius של כפתורים, שדות, כרטיסים ו-Chip, וצבעי גבולות.
כל ה-overrides משתמשים במשתני CSS בלבד, ולכן הם מתחלפים עם ה-theme בלי ליצור theme מחדש. הקוד המלא נמצא ב-`examples/ui-library/src/theme/createIpsTheme.ts`.

### Emotion / styled (בלי MUI)

```tsx
import styled from '@emotion/styled';
import { colorTextIconPrimary, colorSurfaceSurface, spacing4, radiusCard, typographyBody, cssVar } from '@ips/design-tokens';

export const Card = styled.div({
  background: colorSurfaceSurface,
  color: colorTextIconPrimary,        // "var(--ips-color-text-icon-primary)"
  padding: spacing4,
  borderRadius: radiusCard,
  ...typographyBody,                  // fontFamily, fontSize, fontWeight, lineHeight, letterSpacing
  border: `1px solid ${cssVar('color-border-default')}`, // השלמה אוטומטית על שם הטוקן
});
```
ייבוא בשם (named import) עובר tree-shaking. האובייקט `vars` (`vars.color.text['icon-primary']`) נוח יותר, אבל נכנס לבאנדל בשלמותו.

### CSS רגיל / HTML (בלי React)

```html
<link rel="stylesheet" href="/node_modules/@ips/design-tokens/dist/css/tokens.css" />
<!-- או בבאנדלר: import '@ips/design-tokens/css/tokens.css' -->
<html data-theme="light" dir="rtl">
```
```css
.card {
  background: var(--ips-color-surface-surface);
  color: var(--ips-color-text-icon-primary);
  padding: var(--ips-spacing-4);
  border: 1px solid var(--ips-color-border-default);
  border-radius: var(--ips-radius-card);
  font: var(--ips-typography-body);
}
.card__title { font: var(--ips-text-style-h20-bold); }
.badge--pending { color: var(--ips-palette-status-pending-base); background: var(--ips-palette-status-pending-subtle); }
```
```js
// החלפת theme בלי שום ספרייה
document.documentElement.dataset.theme = 'dark';
```

דוגמה מלאה שעובדת, עם stylelint: `examples/css-service`.

### SCSS

```scss
@use '@ips/design-tokens/scss' as t;

.card {
  color: t.$ips-color-text-icon-primary;
  padding: t.$ips-spacing-4;
  border-radius: t.$ips-radius-card;
  @include t.ips-typography('typography-body');
  // Text Style: @include t.ips-typography('text-style-b14-regular');
}
```
- הכתובת הזו עובדת ב-Vite וב-webpack (sass-loader).
- ב-Sass עצמו (CLI או ה-API של Node) כותבים `@use 'pkg:@ips/design-tokens/scss'` ומפעילים את `NodePackageImporter`.
- המשתנים `$ips-*` הם `var(--ips-*)`, ולכן מתחלפים עם ה-theme.
- לחישובים ב-Sass, כמו `color.adjust`, יש ערכים גולמיים ב-`@use '@ips/design-tokens/scss/values-light'`.

### Tailwind v4

```css
/* src/index.css */
@import "tailwindcss";
@import "@ips/design-tokens/tailwind/theme.css";
```
```html
<button class="bg-brand-primary text-palette-neutral-white rounded-button px-4 text-button hover:bg-brand-secondary">שמירה</button>
<p class="text-text-secondary text-b14-regular">טקסט</p>
<div class="border border-border-default rounded-card p-4 bg-surface-surface">…</div>
<span class="text-chart-categorical-cat-2">…</span>
```

| מחלקה | מקור |
| --- | --- |
| `bg-*`, `text-*`, `border-*` | `color.*` (בלי קידומת), ‏`palette.*` (‏`*-palette-*`), ‏`chart.*` (‏`*-chart-*`) |
| `p-1` … `p-8`, ‏`gap-*`, ‏`m-*` | `--spacing` = ‏spacing-1 (4px), ולכן `p-4` = ‏spacing-4 = ‏16px |
| `rounded-*` | `radius.*`: ‏`rounded-card`, ‏`rounded-button` |
| `text-h1`, ‏`text-body`, ‏`text-b14-regular` | `typography.*` ו-`text-style.*` (גודל, line-height, משקל ו-letter-spacing יחד) |
| `text-2xl`, ‏`font-semibold`, ‏`leading-snug`, ‏`tracking-wide` | הסקאלות של Figma |

הפלטה, ה-radius והטיפוגרפיה של Tailwind מבוטלים, ולכן `bg-red-500` לא ייצור CSS בכלל. ה-breakpoints נשארים של Tailwind.
מצב dark עובד לבד: המחלקות מפנות ל-`var(--ips-*)`, ולכן אין צורך ב-`dark:`.

דוגמה מלאה שעובדת (טופס, סטטוסים ו-dark mode): `examples/tailwind-service`.

### Tailwind v3

```js
// tailwind.config.js
module.exports = { presets: [require('@ips/design-tokens/tailwind/preset')] };
```
גם כאן צריך לטעון את `@ips/design-tokens/css/tokens.css` באפליקציה.

### Micro-frontends (Module Federation)

- **ה-shell** טוען את `tokens.css` פעם אחת ומחזיק את ה-`ThemeProvider`.
- **remote** לא מייבא את ה-CSS ישירות. הוא קורא ל-`ensureTokensCss`, שטוען אותו רק כשה-remote רץ לבד:

```ts
import { ensureTokensCss } from '@ips/design-tokens/runtime';
const status = await ensureTokensCss(() => import('@ips/design-tokens/css/tokens.css'), '1.0.0');
// 'present' = ה-shell כבר טען · 'injected' = רץ לבד · 'mismatch' = גרסה אחרת (אזהרה בקונסול)
```
דוגמאות מלאות, כולל remote ישן עם MUI v4, נמצאות ב-`examples/mfe`.

### MUI v4 (רק בתקופת המעבר)

```ts
import { createMuiTheme } from '@material-ui/core/styles';
import { ipsMuiV4ThemeOptions } from '@ips/design-tokens/mui';
const theme = createMuiTheme(ipsMuiV4ThemeOptions.light);
```

### ערכים גולמיים (canvas, ספריות גרפים)

```ts
import { values } from '@ips/design-tokens/values';

const scheme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
const palette = Object.values(values[scheme].chart.categorical); // ['#2b7fff', '#16a98c', ...]
```
משתמשים בזה רק כשאי אפשר להשתמש ב-`var()`. הערכים לא מתחלפים לבד, ולכן צריך לצייר מחדש כשה-theme משתנה.

## Dark mode

- **איך זה עובד:** כל הטוקנים מתחלפים לפי `data-theme="dark"` על `<html>`, או על כל אלמנט אחר, למשל אזור כהה בתוך עמוד בהיר.
- **עם MUI:** ‏`useColorScheme().setMode('dark')` מחליף גם את MUI וגם את הטוקנים.
- **בלי MUI:** ‏`setColorScheme('dark')` מ-`@ips/design-tokens/runtime`.
- **לפי הגדרת מערכת ההפעלה:** טוענים את `css/tokens.auto.css` במקום `tokens.css`.

## אכיפה

```js
// eslint.config.js
import ips from '@ips/eslint-plugin';
export default [ips.configs.recommended];
```
```json
// .stylelintrc.json
{ "extends": ["@ips/stylelint-config"] }
```
- **צבעים קשיחים:** ESLint חוסם hex, ‏rgb() ו-px קשיחים, ומציע את הטוקן עם אותו ערך. למשל עבור `'#C8102E'` הוא יציע `colorFeedbackTextIconError`.
- **משתנים לא קיימים:** stylelint חוסם `var(--ips-*)` שלא קיים, למשל בגלל שגיאת הקלדה.

## הוספה ושינוי של טוקנים

הטוקנים נמצאים ב-`tokens/` ומתוחזקים בקוד, בלי Figma. הערכים ההתחלתיים נלקחו מקובץ ה-Figma ‏Design-System בנובמבר 2026.

```bash
npm run tokens -- find 006aff                                   # יש כבר טוקן כזה?
npm run tokens -- add color.feedback.highlight-subtle "{palette.secondary.50}" --dark "{palette.secondary.75}"
npm run tokens -- set button.radius "{radius.lg}"
npm run tokens -- rename palette.primary.orenge palette.primary.orange
```

כל שינוי נבדק לפני שהוא נשמר. המדריך המלא, עם מבנה הקבצים, מתכונים והסדנה החיה ב-Storybook: **[CONTRIBUTING.md](CONTRIBUTING.md)**.

## גרסאות

`npm run diff` משווה מול הגרסה שפורסמה ומחייב את סוג הגרסה ב-changeset:

| שינוי | גרסה |
| --- | --- |
| טוקן נמחק או שינה סוג | major |
| טוקן נוסף או סומן deprecated | minor |
| ערך השתנה | patch |

## Storybook

**מה יש ב-Storybook של ui-library:**
- **Design System → Controls:** כל הפקדים, במצבים שמצוירים ב-Figma.
- **Foundations** ו-**Component tokens:** הטוקנים עצמם, בלייט ובדארק.

**סדנה חיה:** עם `npm run tokens:watch` כאן ו-`IPS_TOKENS_DIR=…` ב-ui-library, כל שינוי בטוקן מופיע מיד ב-Storybook ([CONTRIBUTING.md](CONTRIBUTING.md#סדנה-חיה-ב-storybook)).

## שאלות נפוצות

**הצבעים לא מופיעים (‏`var(--ips-…)` ריק).**
`tokens.css` לא נטען. צריך לייבא אותו פעם אחת בקובץ הכניסה.

**הגופן לא Rubik.**
החבילה לא כוללת קבצי גופן. צריך לטעון את `@fontsource/rubik` או את ה-CDN הפנימי.

**איך יודעים איזה טוקן מתאים לערך שראיתי ב-Figma?**
- לפי השם: ב-Dev Mode רואים את שם המשתנה, למשל `brand/brand-primary`, ובקוד הוא `--ips-color-brand-primary`.
- לפי הערך: ESLint מציע את הטוקן כשכותבים hex.

**ב-Figma מופיע משתנה כמו `space-200` שלא קיים בחבילה.**
הוא מספרייה אחרת ב-Figma, לא מהקובץ Design-System (ראו `FIGMA-REPORT.md`). מחפשים את הערך עם `npm run tokens -- find`, ואם אין טוקן מתאים, מוסיפים אחד.

**הבדיקות נכשלות על "known-issues".**
- **בעיה חדשה:** שינוי בטוקן יצר בעיית ניגודיות או dark mode חדשה. מתקנים את הטוקן.
- **בעיה שתוקנה:** בעיה ישנה כבר לא קיימת. מוחקים אותה עם `node scripts/check-quality.mjs --update`.
