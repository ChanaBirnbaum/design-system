# שירות לדוגמה: Tailwind v4 עם @ips/design-tokens

דף אחד (טופס, סטטוסים, התראות וגרף) שבנוי רק מ-Tailwind ומטוקנים, בלי React ובלי MUI.

```bash
npm install
npm run dev -w @ips/example-tailwind-service
```

## מה צריך בפרויקט שלכם

| קובץ | מה יש בו |
| --- | --- |
| `src/main.css` | `@import "tailwindcss"` ואז `@import "@ips/design-tokens/tailwind/theme.css"`. זה כל החיבור. |
| `src/main.js` | טעינת הגופן Rubik, וכפתור light/dark שמחליף `data-theme` על `<html>` |
| `vite.config.js` | `@tailwindcss/vite` |

## מחלקות

**צבעים**
- `bg-surface-background`, ‏`text-text-icon-primary`, ‏`border-border-default` הם `color.*`.
- `bg-palette-status-pending-subtle` הוא `palette.*`.
- `bg-chart-categorical-cat-1` הוא `chart.*`.

**טקסט:** ‏`text-h3`, ‏`text-body`, ‏`text-label`, ‏`text-caption`. כל מחלקה קובעת גודל, משקל ו-line-height.

**רווחים ופינות**
- `p-4` הוא 16px, כי ה-spacing של Tailwind הוא spacing-1 (‏4px).
- `rounded-card`, ‏`rounded-chip`.

**טוקני פקדים** (`button.*`, ‏`field.*`):
- הם משתני CSS, ולכן כותבים אותם כ-arbitrary values: `h-(--ips-button-medium-height)`, ‏`bg-(color:--ips-button-primary-bg)`.
- בקובץ `main.css` הם מקובצים למחלקות `btn-primary`, ‏`btn-secondary` ו-`field`, כך שהכפתורים והשדות נראים בדיוק כמו ב-ui-library.

**מה לא קיים:** הפלטה של Tailwind מבוטלת, ולכן אין `bg-blue-500`. משתמשים רק בצבעים של המערכת.
