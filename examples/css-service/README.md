# שירות לדוגמה: CSS רגיל עם @ips/design-tokens

אותו דף כמו בדוגמת Tailwind, ב-HTML וב-CSS רגילים. כל ערך כתוב כ-`var(--ips-…)`.

```bash
npm install
npm run dev -w @ips/example-css-service
npm run lint:css -w @ips/example-css-service   # stylelint: חוסם hex וערכים קשיחים
```

## מה צריך בפרויקט שלכם

1. **לטעון את הטוקנים פעם אחת:** `import '@ips/design-tokens/css/tokens.css'`.
   - בלי bundler: `<link rel="stylesheet" href="…/@ips/design-tokens/dist/css/tokens.css">`.
2. **בכל מקום להשתמש במשתנים**, למשל `color: var(--ips-color-text-icon-primary)`, ‏`padding: var(--ips-spacing-4)`, ‏`font: var(--ips-typography-body)`.
3. **dark mode:** ‏`document.documentElement.dataset.theme = 'dark'`. כל המשתנים מתחלפים לבד.

ב-`src/styles.css` יש דוגמאות לשדה (`.field`) ולכפתורים (`.btn`). הם בנויים מאותם טוקני פקדים (`field.*`, ‏`button.*`) ש-ui-library משתמשת בהם.

איפה מוצאים את שמות המשתנים:
- ב-Storybook או בדמו של ui-library, בעמודי "מערכת עיצוב". לחיצה על שם מעתיקה אותו.
- בטרמינל: `npm run tokens -- find <שם או צבע>`.
