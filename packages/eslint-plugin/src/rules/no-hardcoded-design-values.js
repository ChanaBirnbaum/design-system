import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { tokens } = require('@ips/design-tokens/json/tokens.json');

const HEX = /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/i;
const COLOR_FN = /\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(/i;
const PX = /(?<![\w.-])-?\d*\.?\d+px\b/;

/** CSS / sx / style properties whose values must come from tokens (camelCase and kebab-case). */
const SCALE_PROPS = new Set(
  [
    'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginInline', 'marginInlineStart', 'marginInlineEnd', 'marginBlock',
    'padding', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'paddingInline', 'paddingInlineStart', 'paddingInlineEnd', 'paddingBlock',
    'gap', 'rowGap', 'columnGap', 'fontSize', 'lineHeight', 'letterSpacing', 'fontWeight', 'borderRadius', 'zIndex',
    'm', 'mt', 'mb', 'ml', 'mr', 'mx', 'my', 'p', 'pt', 'pb', 'pl', 'pr', 'px', 'py',
  ].flatMap((p) => [p, p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)]),
);

/** hex (lowercase) -> token names with that value in the light theme, semantic first (color.* > theme.* > palette.* > chart.*) */
const RANK = { color: 0, theme: 1, palette: 2, chart: 3 };
const byColor = new Map();
for (const t of [...tokens].sort((a, b) => (RANK[a.path[0]] ?? 9) - (RANK[b.path[0]] ?? 9))) {
  if (t.type !== 'color' || t.deprecated || t.layer === 'component') continue;
  const v = String(t.values.light).toLowerCase();
  byColor.set(v, [...(byColor.get(v) ?? []), t.js]);
}
/** Numbers that are raw px/arbitrary even inside MUI sx (spacing and borderRadius numbers are theme multipliers there). */
const NUMERIC_PROPS = new Set(['fontSize', 'font-size', 'letterSpacing', 'letter-spacing', 'zIndex', 'z-index']);

const deprecated = new Map(tokens.filter((t) => t.deprecated).map((t) => [t.js, t]));
const camel = (kebab) => kebab.replace(/-(\w)/g, (_, c) => c.toUpperCase());

function propertyName(node) {
  const p = node.parent;
  if (p?.type === 'Property' && p.value === node) {
    return p.key.type === 'Identifier' ? p.key.name : String(p.key.value);
  }
  return undefined;
}

export default {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow hard-coded colors and scale values; use @ips/design-tokens instead.' },
    hasSuggestions: true,
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          allowPx: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      color: 'Hard-coded color "{{value}}". Use a semantic token from @ips/design-tokens{{hint}}.',
      scale: 'Hard-coded {{prop}} "{{value}}". Use a space/size/font/radius token from @ips/design-tokens.',
      deprecated: '"{{name}}" is deprecated since {{since}}; use "{{replacement}}".',
      useToken: 'Replace with {{token}}',
    },
  },

  create(context) {
    const allowPx = new Set(context.options[0]?.allowPx ?? ['1px', '0px']);

    function checkString(node, raw) {
      const color = raw.match(HEX)?.[0] ?? (COLOR_FN.test(raw) ? raw.match(/\b\w+\([^)]*\)/)?.[0] : undefined);
      if (color) {
        const candidates = byColor.get(color.toLowerCase()) ?? [];
        context.report({
          node,
          messageId: 'color',
          data: { value: color, hint: candidates.length ? ` (same value as: ${candidates.slice(0, 3).join(', ')})` : '' },
          suggest: candidates.slice(0, 3).map((token) => ({
            messageId: 'useToken',
            data: { token },
            fix: (fixer) => (node.type === 'Literal' && raw === color ? fixer.replaceText(node, token) : null),
          })),
        });
        return;
      }
      const prop = propertyName(node);
      const px = raw.match(PX)?.[0];
      if (px && !allowPx.has(px) && (prop === undefined ? isCssTemplate(node) : SCALE_PROPS.has(prop))) {
        context.report({ node, messageId: 'scale', data: { prop: prop ?? 'value', value: px } });
      }
    }

    function isCssTemplate(node) {
      const tpl = node.type === 'TemplateLiteral' ? node : node.parent;
      const tag = tpl?.parent?.type === 'TaggedTemplateExpression' ? tpl.parent.tag : undefined;
      if (!tag) return false;
      const name = tag.type === 'Identifier' ? tag.name : tag.type === 'MemberExpression' ? tag.object.name : tag.type === 'CallExpression' ? tag.callee.name ?? tag.callee.object?.name : '';
      return ['css', 'styled', 'keyframes', 'injectGlobal', 'createGlobalStyle'].includes(name);
    }

    return {
      Literal(node) {
        if (typeof node.value === 'string') checkString(node, node.value);
        else if (typeof node.value === 'number' && node.value !== 0) {
          const prop = propertyName(node);
          if (prop && NUMERIC_PROPS.has(prop)) {
            context.report({ node, messageId: 'scale', data: { prop, value: String(node.value) } });
          }
        }
      },
      TemplateElement(node) {
        checkString(node, node.value.cooked ?? node.value.raw);
      },
      ImportSpecifier(node) {
        const dep = deprecated.get(node.imported.name);
        if (dep && node.parent.source.value === '@ips/design-tokens') {
          const replacement = camel(dep.deprecated.replacement.replaceAll('.', '-'));
          context.report({
            node,
            messageId: 'deprecated',
            data: { name: node.imported.name, since: dep.deprecated.since, replacement },
            fix: (fixer) => fixer.replaceText(node.imported, replacement),
          });
        }
      },
    };
  },
};
