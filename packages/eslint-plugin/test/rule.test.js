import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';
import rule from '../src/rules/no-hardcoded-design-values.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } },
});

tester.run('no-hardcoded-design-values', rule, {
  valid: [
    `import { colorTextIconPrimary } from '@ips/design-tokens'; const s = { color: colorTextIconPrimary };`,
    `const s = { padding: 2, mt: 1, borderRadius: 2 };`, // MUI sx theme multipliers
    `const s = { borderWidth: '1px', margin: 0 };`,
    `const el = <Box sx={{ color: 'text.primary', p: 2 }} />;`,
    `const id = '#main-content';`, // not a color
    'const msg = `Width is 300px`;', // untagged template, not CSS
  ],
  invalid: [
    {
      code: `const s = { color: '#C8102E' };`, // Figma feedback/red-base
      errors: [{ messageId: 'color', suggestions: [{ messageId: 'useToken', output: `const s = { color: colorFeedbackTextIconError };` }, { messageId: 'useToken', output: `const s = { color: colorFeedbackErrorSolid };` }, { messageId: 'useToken', output: `const s = { color: themeErrorMain };` }] }],
    },
    { code: `const el = <div style={{ background: 'rgba(0,0,0,.5)' }} />;`, errors: [{ messageId: 'color' }] },
    { code: `const s = { fontSize: '13px' };`, errors: [{ messageId: 'scale' }] },
    { code: `const s = { fontSize: 13, zIndex: 9999 };`, errors: [{ messageId: 'scale' }, { messageId: 'scale' }] },
    { code: `const s = { borderRadius: '6px' };`, errors: [{ messageId: 'scale' }] },
    { code: 'const B = styled.button`padding: 10px; color: #dc2626;`;', errors: [{ messageId: 'color' }] },
    { code: 'const c = css`margin-inline-start: 12px;`;', errors: [{ messageId: 'scale' }] },
  ],
});
