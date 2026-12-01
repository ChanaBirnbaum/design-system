import stylelint from 'stylelint';
import { describe, it, expect } from 'vitest';
import config from '../index.js';

const lint = async (code, customSyntax) => {
  const { results } = await stylelint.lint({ code, config, customSyntax });
  return results[0].warnings.map((w) => w.rule);
};

describe('@ips/stylelint-config', () => {
  it('accepts token usage', async () => {
    expect(
      await lint(`.a { color: var(--ips-color-text-icon-primary); padding: var(--ips-spacing-4) var(--ips-spacing-6); margin: calc(var(--ips-spacing-2) * -1); border-radius: var(--ips-radius-card); background: transparent; }`),
    ).toEqual([]);
  });

  it('accepts $ips-* variables in SCSS', async () => {
    expect(await lint(`@use '@ips/design-tokens/scss' as t;\n.a { color: t.$ips-color-text-icon-primary; }`, 'postcss-scss')).toEqual([]);
  });

  it('rejects hard-coded values', async () => {
    const rules = await lint(`.a { color: #DC2626; font-size: 13px; padding: 10px; box-shadow: 0 1px 2px rgba(0,0,0,.2); z-index: 9999; }`);
    expect(rules).toContain('color-no-hex');
    expect(rules).toContain('function-disallowed-list');
    expect(rules.filter((r) => r === 'scale-unlimited/declaration-strict-value').length).toBeGreaterThanOrEqual(4);
  });

  it('rejects unknown and locally declared --ips-* variables', async () => {
    const rules = await lint(`:root { --ips-my-color: red; } .a { color: var(--ips-color-text-icon-primry); }`);
    expect(rules).toContain('csstools/value-no-unknown-custom-properties');
    expect(rules).toContain('property-disallowed-list');
  });
});
