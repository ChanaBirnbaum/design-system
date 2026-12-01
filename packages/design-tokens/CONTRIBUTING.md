# הוספה ושינוי של טוקנים

אין צורך ב-Figma. הטוקנים נמצאים בקבצי JSON בתיקייה `tokens/`, ועורכים אותם בפקודה `npm run tokens`. אפשר גם לערוך ידנית, והבדיקות יתפסו טעויות.
כל שינוי עובר דרך PR: מפתח יוצר אותו, ומעצב ומפתח מאשרים אותו לפי ה-Storybook של ה-PR.

## איפה כל דבר נמצא

```
tokens/
  core/        ערכי בסיס: אין להם משמעות, רק ערך
    palette.json      צבעים (primary, grey, feedback, status …)
    chart.json        צבעי גרפים
    typography.json   גדלי גופן, משקלים, line-height, letter-spacing, משפחת גופן, סגנונות טקסט
    text-style.json   ה-Text Styles מ-Figma (H32_Bold …)
    spacing.json  radius.json  elevation.json
  semantic/    משמעות: "צבע טקסט ראשי", "רקע", "שגיאה"
    color.json        color.* — הבחירה הראשונה לשימוש בקוד
    theme.json        theme.* — הפלטה של MUI
  component/   פקד אחד לכל קובץ: button, field, checkbox, radio, switch, tabs, stepper, table, menu, badge, upload, readonly, icon-button
```

**הכלל:** כל שכבה יכולה להפנות רק לשכבה שמתחתיה:
- `component` מפנה ל-`semantic` או ל-`core`.
- `semantic` מפנה ל-`core`.
- ערכי hex כותבים רק ב-`core/palette.json` או ב-`core/chart.json`.

## צורת הקובץ

```jsonc
{
  "palette": {
    "$type": "color",                                       // נכון לכל מה שבתוך הקבוצה
    "primary": {
      "light": { "$value": "#006aff" },                     // אותו ערך ב-light וב-dark
      "dark":  { "$value": { "light": "#00033d", "dark": "#4d9cff" } }   // ערך שונה ב-dark
    }
  }
}
```

**הפניה לטוקן אחר:** כותבים את שמו בסוגריים מסולסלים, למשל `"{palette.grey.300}"`. ב-dark ההפניה מקבלת אוטומטית את ערך ה-dark של היעד.

**ממה מורכב השם:** מהנתיב בקובץ. `button.primary.bg` הופך ל:

| איפה | השם |
| --- | --- |
| CSS | `--ips-button-primary-bg` |
| JS | `buttonPrimaryBg` |
| ב-ui-library | `theme.custom.tokens.button.primary.bg` |

## הפקודות

```bash
cd packages/design-tokens

npm run tokens -- find 006aff                 # יש כבר טוקן עם הערך הזה? (גם לפי שם: npm run tokens -- find brand)
npm run tokens -- show button.primary.bg      # כל הפרטים על טוקן: שמות ב-CSS/JS/SCSS, ערכים
npm run tokens -- add <path> <value> [--dark <value>] [--description "…"] [--file core/<name>]
npm run tokens -- set <path> <value> [--dark <value> | --dark same]
npm run tokens -- rename <old> <new>          # השם הישן נשאר כ-deprecated עד הגרסה הראשית הבאה
npm run tokens -- remove <path>               # breaking — עדיף rename
npm run tokens -- help
```

ה-`--` אחרי `npm run tokens` חובה. בלעדיו npm לוקח לעצמו דגלים כמו `--dark`, והם לא מגיעים לפקודה. הפקודות עובדות גם משורש הריפו.

כל פקודה:
1. בודקת את השינוי לפני השמירה. אם יש בעיה, היא לא שומרת כלום ומסבירה מה לא תקין.
2. אחרי השמירה בונה את החבילה מחדש ומציגה את הטוקן: השם שלו בכל פורמט והערכים ב-light וב-dark.

## מתכונים

**צבע חדש לסטטוס, עם ערך שונה ב-dark:**
```bash
npm run tokens -- add palette.status.blocked-base "#b42318" --dark "#f97066"
npm run tokens -- add palette.status.blocked-subtle "#fef3f2" --dark "#3a1210"
```

**צבע סמנטי שמשתמש בצבעים קיימים:**
```bash
npm run tokens -- add color.feedback.highlight-subtle "{palette.secondary.50}" --dark "{palette.secondary.75}" \
  --description "רקע לשורה מודגשת"
```

**שינוי מראה של פקד, למשל כפתור עם פינות של 12px:**
```bash
npm run tokens -- set button.radius "{radius.lg}"
```
ה-Storybook של ui-library מציג את השינוי מיד (ראו [סדנה חיה](#סדנה-חיה-ב-storybook) בהמשך).

**פקד חדש:** יוצרים קובץ `component/<name>.json`. הטוקן הראשון קובע את הקובץ, והבאים נכנסים אליו לבד:
```bash
npm run tokens -- add tooltip.radius "{radius.sm}" --file component/tooltip --description "Tooltip"
npm run tokens -- add tooltip.bg "{palette.primary.dark}"
npm run tokens -- add tooltip.color "{palette.static.white}"
```
אחר כך ב-ui-library מוסיפים override ב-`src/theme/components/` שקורא את `t.tooltip.*`.

**ערכים שאין ב-Figma בכלל:**
```bash
npm run tokens -- add breakpoint.md 900px --file core/layout --description "Not in Figma"
```
`breakpoint.*` נכנס אוטומטית ל-MUI, ל-Tailwind ול-mixin ‏`ips-up` ב-SCSS.

**שינוי שם, למשל תיקון שגיאת כתיב:**
```bash
npm run tokens -- rename palette.primary.orenge palette.primary.orange
```
אצל הצרכנים מריצים `npx ips-tokens-codemod src/`, והוא מחליף את השם הישן בכל הקוד.

## אחרי שינוי

```bash
npm run build && npm test      # כולל בדיקת ניגודיות ו-dark mode
npm run changeset               # תיאור קצר; סוג הגרסה: patch = ערך השתנה, minor = נוסף, major = נמחק או שונה שם
```
ה-PR מריץ את אותן בדיקות, ובנוסף משווה צילומי מסך של כל הפקדים.
`npm run diff` מוודא שסוג הגרסה ב-changeset מתאים לשינוי.

**ניגודיות:**
- `npm run quality` מציג בעיות ניגודיות ו-dark mode.
- בעיה חדשה מכשילה את הבדיקות.
- בעיה שתיקנתם צריך למחוק מ-`config/known-issues.json` עם `npm run quality --update`.

## סדנה חיה ב-Storybook

כשמעצבים פקד, רוצים לראות כל שינוי בטוקן מיד:

```bash
# חלון 1 — design-tokens: בונה מחדש בכל שמירה של קובץ ב-tokens/
cd design-system/packages/design-tokens && npm run tokens:watch

# חלון 2 — ui-library: Storybook שקורא את הטוקנים מהתיקייה המקומית
cd ui-library && IPS_TOKENS_DIR=../design-system/packages/design-tokens npm run storybook
# ב-PowerShell:  $env:IPS_TOKENS_DIR="..\design-system\packages\design-tokens"; npm run storybook
```

ב-Storybook פותחים את **Design System → Controls**. העמוד מציג את כל הפקדים במצבים שמצוירים ב-Figma.
עמודי **Foundations** ו-**Component tokens** מציגים את הטוקנים עצמם.

## מה לא עושים

| לא | למה ומה במקום |
| --- | --- |
| hex ב-semantic, ב-component, ב-ui-library או באפליקציה | הבדיקות ו-ESLint חוסמים. מוסיפים צבע ל-`core/palette.json` ומפנים אליו. |
| ערך קשיח ב-`createIpsTheme` או ב-`sx` של רכיב | ערך כזה לא מתעדכן כשהטוקן משתנה, ולא מתחלף ב-dark. מוסיפים טוקן. |
| עריכה של `dist/` או של `.tokens/` | אלה קבצים שנוצרים בבנייה, ונמחקים בבנייה הבאה. |
| מחיקה של טוקן שמשתמשים בו | `rename` משאיר את השם הישן כ-alias, והקוד הקיים ממשיך לעבוד. |
