# דוח בדיקה: קובץ Figma ‏Design-System

> **עדכון:** מאז הבדיקה הטוקנים מתוחזקים בקוד ([CONTRIBUTING.md](CONTRIBUTING.md)), ותיקון ב-Figma כבר לא מגיע לספרייה לבד.
> חלק מהבעיות כבר תוקנו בקוד:
> - ה-dark של `theme.*`
> - `primary.main` ‏(‎#006aff‎, כמו בפקדים)
> - contrastText לבן קבוע
>
> השאר מופיעות ב-`config/known-issues.json`.

הבדיקה נעשתה ב-12.11.2026. נקראו 7 collections, ‏251 משתנים ו-14 Text Styles.
הספרייה משקפת את Figma אחד-לאחד, ו-218 בדיקות מאמתות כל ערך מול Figma בשני ה-themes. **לא שיניתי אף ערך בקוד.** 
הבעיות שהבדיקות האוטומטיות מוצאות רשומות ב-`config/known-issues.json`. כל תיקון ב-Figma יורד מהרשימה, וכל בעיה חדשה מכשילה את ה-build.

## 🔴 חוסם: dark mode של ה-collection ‏theme (MUI) הפוך

ה-primitives כבר מתהפכים במצב Dark: למשל `grey/900` הוא ‎#171923‎ ב-Light ו-‎#f7fafc‎ ב-Dark.
בנוסף, ה-collection ‏theme במצב Dark מצביע על האינדקס ההפוך: `background/default` ← `grey/900`, ‏`text/primary` ← `grey/100`.
שני ההיפוכים מבטלים זה את זה, וכך ב-dark של MUI:

| טוקן | ערך ב-dark | התוצאה |
| --- | --- | --- |
| `theme.background.default` | ‎#f7fafc‎ | רקע בהיר |
| `theme.background.paper` | ‎#edf2f7‎ | כרטיסים בהירים |
| `theme.text.primary` | ‎#2d3748‎ | טקסט כהה |
| `theme.error.main` על paper | ‎2.46:1‎ | לא עומד ב-AA |

בצילום `examples/ui-library/visual/__screenshots__/components-overview--default--dark.png` רואים את זה: רקע בהיר עם התראות כהות.
אף frame בקובץ לא מוגדר למצב Dark, ולכן הבעיה לא נראתה ב-Figma.

**התיקון המוצע:** במצב Dark של theme להצביע על אותם primitives כמו במצב Light, בדיוק כמו ש-semantic עושה. ה-primitives כבר מתחלפים בעצמם.
לדוגמה: `background/default` ← `neutral/blue-gray-50`, ‏`background/paper` ← `neutral/white`, ‏`text/primary` ← `grey/700`, ‏`divider` ← `grey/200`.

## 🔴 משתנים מספרייה אחרת

**1. semantic מצביע על ספרייה חיצונית.** 12 טוקנים ב-semantic מצביעים על `gray/gray-200`, ‏`gray/gray-400` ו-`gray/gray-700`. המשתנים האלה שייכים ל-collection בשם "primitives" **בקובץ Figma אחר**, ולא לקובץ הזה.
הטוקנים: neutral-strong, ‏neutral, ‏neutral-subtle, ‏text-icon-primary (dark), ‏text-secondary, ‏text-light, ‏text-icon-disabled, ‏divider-default, ‏divider-inverted (dark), ‏border-default, ‏border-hover, ‏border-disabled.
בספרייה שמרתי את הערכים שלהם כתמונת מצב (`palette.gray.*`), ו-`npm run lint` מציג עליהם אזהרה. אם מישהו ישנה את הקובץ האחר, הערכים יזוזו בלי שנדע.
**התיקון:** להצביע על ה-primitives המקומיים.
- `gray-700` זהה ל-`grey/600`.
- `gray-400` זהה ל-`grey/400`.
- `gray-200` שונה רק ב-dark: ‎#2d3748‎ מול ‎#374151‎ ב-`grey/200`.

**2. העיצובים עצמם משתמשים בספריות אחרות.** סרקתי 44,018 שכבות בקובץ:
- **Space**: ‏9,220 חיבורים, למשל `space-200` ו-`space-300`.
- **Colors**: ‏5,645 חיבורים, למשל `Text & Icon/subtle-primary`.
- **Border**: ‏699 חיבורים.
- עוד כמה ספריות קטנות יותר.

הערכים האלה **לא נמצאים בקובץ הזה, ולכן גם לא בחבילה**. מפתח שיראה `space-200` ב-Dev Mode לא ימצא טוקן כזה בקוד.
צריך להחליט: להעביר את הרכיבים למשתנים של הקובץ הזה (spacing, ‏semantic), או להוסיף את הספריות האלה לחבילה.

## 🟠 ניגודיות (WCAG 2.2 AA)

| בדיקה | Light | Dark | נדרש |
| --- | --- | --- | --- |
| `color.text.light` על surface | 2.26:1 | 4.06:1 | 4.5 |
| `color.border.default` על surface (גבול של שדה קלט) | 1.23:1 | 1.36:1 | 3 |
| `chart.categorical.cat-2` על לבן | 2.96:1 | ✓ | 3 |
| `chart.categorical.cat-3` על לבן | 2.15:1 | ✓ | 3 |
| `chart.categorical.cat-6` על לבן | 2.91:1 | ✓ | 3 |
| `theme.secondary.contrast-text` על secondary.main | ✓ | 3.50:1 | 4.5 |

את הבעיה האחרונה גורם `neutral/white`, שהוא ‎#1a202c‎ (כהה) במצב Dark. ‏contrastText צריך משתנה לבן שלא מתחלף לפי mode.
`border-default` מספיק לקו מפריד, אבל לא לגבול של שדה קלט. אפשר לבחור טוקן כהה יותר לשדות.

## 🟡 עקביות ושמות

1. **שתי מערכות טיפוגרפיה.** ה-Text Styles (H32_Bold וכו') לא מחוברים ל-Variables ‏`styles/*`, ויש ביניהם הבדלים:
   - `h3` הוא semibold. ל-H20 יש רק Bold, ‏Medium ו-Regular.
   - `body` הוא 14px עם line-height ‏1.5, אבל `B14_Regular` הוא 14px עם 1.25.
   - ל-`B14_Medium` יש line-height ‏100%.

   בחבילה יש את שתיהן: `typography.*` ו-`text-style.*`. מומלץ לחבר את ה-Text Styles ל-Variables ולהשאיר מערכת אחת.
2. **אין משתנה font-family.** ‏Rubik נלקח מה-Text Styles.
3. **66 Color Styles בלי צבע.** ‏blue-900, ‏gray-700, ‏green-base ועוד: לסגנונות אין fill, ואף שכבה לא משתמשת בהם. כנראה אלה שאריות שכדאי למחוק.
4. **action ב-theme בלי alias.** ‏`action/hover`, ‏`selected`, ‏`focus` ו-`disabled` הם hex עם שקיפות, ולא alias. אם `primary/dark` ישתנה, הם לא יתעדכנו.
5. **ערכים כפולים במקום alias:**
   - `action-icon/delete` = ‏`feedback/red-base`
   - `action-icon/info` = ‏`feedback/blue-base`
   - `action-icon/add` = ‏`status/active-base` = ‏`feedback/green-base`
   - `status/active-subtle` = ‏`feedback/green-subtle`
   - `action-icon/default` = ‏`status/draft-base`
   - `action-icon/export` = ‏`status/new-base`
   - `chart cat-1`, ‏`cat-2`, ‏`cat-3` ו-`cat-6` = ‏`action-icon` filter, ‏share, ‏favorite ו-edit
6. **primitives עם אותו ערך בשני ה-modes:** ‏`primary/light`, ‏`primary/orenge`, ‏`secondary/60`, ‏`neutral/gray-1..3` ו-`neutral/background` (‎#fbfbfb‎ גם ב-dark). צריך לבדוק שזה מכוון.
7. **שמות:**
   - `primary/orenge` (צריך להיות orange)
   - `grey/*` מקומי מול `gray/*` מהספרייה האחרת
   - `neutral/neutral` ו-`surface/surface`
   - `categorical/cat-1`

   שינוי שם הוא breaking change. לכן הספרייה שומרת על השמות הקיימים, וכשיתוקנו נשתמש ב-deprecated וב-codemod.
8. **חסר ב-Figma:**
   - צללים (Effect Styles)
   - breakpoints
   - z-index
   - משכי אנימציה
   - עובי גבול
   - גדלי אייקונים ופקדים

   כרגע MUI ו-Tailwind משתמשים בברירות המחדל שלהם עבור הערכים האלה.

## איך השימוש בקובץ נראה בפועל

- primitives: ‏12,469 חיבורים
- semantic: ‏192 חיבורים
- theme: ‏0 חיבורים

בגלל זה `palette.*` ציבורי בחבילה. אחרי שהעיצובים יעברו ל-semantic, אפשר יהיה להוסיף ל-ESLint אזהרה על שימוש ישיר ב-palette.
