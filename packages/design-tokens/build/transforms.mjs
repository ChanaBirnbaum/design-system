/**
 * Custom Style Dictionary hooks for @ips/design-tokens.
 * Every hook is registered once on the StyleDictionary class (see build.mjs).
 */

export const PREFIX = 'ips';
export const BASE_FONT_SIZE = 16;

/**
 * Top-level groups that are private (resolved, never emitted). Empty: the Figma primitives are used
 * directly in the designs, so palette.* is public (ESLint can warn on it later).
 */
export const PRIVATE_GROUPS = new Set();

/** Dimension groups emitted in rem (scale with user font-size); everything else stays px. */
const REM_GROUPS = new Set(['spacing', 'font-size']);
/** Inside REM_GROUPS, these sub-paths stay px (hairlines and rings must not scale). */
const PX_EXCEPTIONS = [];

const pxToRem = (value) => {
  const n = parseFloat(value);
  if (Number.isNaN(n)) return value;
  if (n === 0) return '0';
  return `${+(n / BASE_FONT_SIZE).toFixed(4)}rem`;
};

const isPx = (v) => typeof v === 'string' && /^-?\d*\.?\d+px$/.test(v.trim());

export const transforms = {
  /** px -> rem for spacing, sizes and font sizes. */
  'ips/size/rem': {
    type: 'value',
    transitive: true,
    filter: (token) => {
      const type = token.$type ?? token.type;
      const path = token.path.join('.');
      return (
        type === 'dimension' &&
        REM_GROUPS.has(token.path[0]) &&
        !PX_EXCEPTIONS.some((re) => re.test(path))
      );
    },
    transform: (token) => {
      const v = token.$value ?? token.value;
      return isPx(v) ? pxToRem(v) : v;
    },
  },

  /** Typography composite -> object with CSS-ready sub-values (rem font size, unitless line-height). */
  'ips/typography/object': {
    type: 'value',
    transitive: true,
    filter: (token) => (token.$type ?? token.type) === 'typography',
    transform: (token) => {
      const v = token.$value ?? token.value;
      if (typeof v !== 'object') return v;
      return {
        fontFamily: Array.isArray(v.fontFamily) ? toFontStack(v.fontFamily) : v.fontFamily,
        fontWeight: Number(v.fontWeight),
        fontSize: isPx(v.fontSize) ? pxToRem(v.fontSize) : v.fontSize,
        lineHeight: Number(v.lineHeight),
        letterSpacing: v.letterSpacing === '0px' ? '0' : v.letterSpacing,
      };
    },
  },

  /** fontFamily arrays -> CSS font stack string. */
  'ips/fontFamily/css': {
    type: 'value',
    transitive: true,
    filter: (token) => (token.$type ?? token.type) === 'fontFamily',
    transform: (token) => {
      const v = token.$value ?? token.value;
      return Array.isArray(v) ? toFontStack(v) : v;
    },
  },

  /** Shadow object -> CSS box-shadow shorthand. */
  'ips/shadow/css': {
    type: 'value',
    transitive: true,
    filter: (token) => (token.$type ?? token.type) === 'shadow',
    transform: (token) => {
      const v = token.$value ?? token.value;
      const list = Array.isArray(v) ? v : [v];
      return list
        .map((s) =>
          typeof s === 'string'
            ? s
            : [s.inset ? 'inset' : '', s.offsetX, s.offsetY, s.blur, s.spread, s.color]
                .filter(Boolean)
                .join(' '),
        )
        .join(', ');
    },
  },

  /** cubicBezier array -> cubic-bezier() */
  'ips/cubicBezier/css': {
    type: 'value',
    filter: (token) => (token.$type ?? token.type) === 'cubicBezier',
    transform: (token) => {
      const v = token.$value ?? token.value;
      return Array.isArray(v) ? `cubic-bezier(${v.join(', ')})` : v;
    },
  },

  /** Font weights as numbers (sd-transforms emits strings), so JS/MUI consumers get 400, not "400". */
  'ips/fontWeight/number': {
    type: 'value',
    transitive: true,
    filter: (token) => (token.$type ?? token.type) === 'fontWeight',
    transform: (token) => {
      const v = token.$value ?? token.value;
      return Number.isNaN(Number(v)) ? v : Number(v);
    },
  },

  /** Uppercase hex -> lowercase, and drop redundant alpha "ff". Keeps outputs diff-stable. */
  'ips/color/normalize': {
    type: 'value',
    transitive: true,
    filter: (token) => (token.$type ?? token.type) === 'color',
    transform: (token) => {
      const v = String(token.$value ?? token.value);
      return /^#[0-9a-f]{8}$/i.test(v) && v.toLowerCase().endsWith('ff')
        ? v.slice(0, 7).toLowerCase()
        : v.toLowerCase();
    },
  },
};

export function toFontStack(families) {
  return families
    .map((f) => (/\s/.test(f) && !/^["']/.test(f) ? `"${f}"` : f))
    .join(', ');
}

export const filters = {
  /** Public tokens: everything except private primitives. */
  'ips/public': (token) => !PRIVATE_GROUPS.has(token.path[0]),
};
