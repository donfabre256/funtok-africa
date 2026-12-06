import postcss from 'postcss';
import presetEnv from 'postcss-preset-env';
import valueParser from 'postcss-value-parser';
import selectorParser from 'postcss-selector-parser';

// Keep variables (Chrome 49+) so per-element animation and Radix values still work.
// Convert color tokens before color-mix; custom-property values need explicit conversion.
export async function compileAndroidCss(css) {
  const root = postcss.parse(css);
  const defaults = postcss.rule({ selector: '*,::before,::after' });
  root.walkAtRules('property', rule => {
    const initial = rule.nodes?.find(n => n.type === 'decl' && n.prop === 'initial-value');
    if (initial) defaults.append({ prop: rule.params, value: initial.value });
    rule.remove();
  });
  // Defaults belong to the first layer, never the higher-priority unlayered
  // cascade, otherwise utility-set transform variables would be overwritten.
  const properties = postcss.atRule({ name: 'layer', params: 'properties' });
  properties.append(defaults);
  root.prepend(properties);
  root.walkRules(rule => {
    rule.selector = selectorParser(selectors => {
      selectors.walkPseudos(pseudo => { if (pseudo.value === ':where') pseudo.value = ':is'; });
    }).processSync(rule.selector);
  });
  root.walkDecls(decl => {
    decl.value = decl.value.replace(/(\d*\.?\d+)[dsl]vh\b/g, '$1vh').replace(/(\d*\.?\d+)[dsl]vw\b/g, '$1vw');
    const parsed = valueParser(decl.value);
    parsed.walk(node => {
      if (node.type === 'function' && node.value === 'env') {
        node.type = 'word'; node.value = '0px'; delete node.nodes;
      }
      if (node.type === 'function' && ['max', 'min', 'clamp'].includes(node.value)) {
        const args = valueParser.stringify(node.nodes).split(',');
        const fallback = node.value === 'clamp' ? args[1] : args[0];
        node.type = 'word'; node.value = fallback?.trim() || '0px'; delete node.nodes;
      }
    });
    decl.value = parsed.toString();
  });
  // Resolve only static color token values, not dynamic transforms or component variables.
  const tokens = new Map();
  root.walkDecls(/^--/, d => {
    if (/oklch\(|oklab\(/.test(d.value) && !d.value.includes('var(')) tokens.set(d.prop, d.value);
  });
  root.walkDecls(d => {
    d.value = d.value.replace(/var\((--[\w-]+)\)/g, (all, name) => tokens.get(name) ?? all);
  });
  const result = await postcss([presetEnv({
    browsers: ['Chrome >= 51'], stage: 2, preserve: false,
    features: { 'custom-properties': false, 'cascade-layers': true, 'nesting-rules': true, 'is-pseudo-class': true },
    autoprefixer: { grid: false },
  })]).process(root, { from: undefined });
  // The old engine has neither independent transforms nor @property registration.
  result.root.walkRules(rule => {
    const transforms = [];
    rule.walkDecls(d => {
      if (d.prop === 'translate') { transforms.push(`translate(${d.value.trim().split(/\s+(?![^()]*\))/).slice(0, 2).join(',')})`); d.remove(); }
      if (d.prop === 'rotate') { transforms.push(`rotate(${d.value})`); d.remove(); }
      if (d.prop === 'scale') { transforms.push(`scale(${d.value.trim().split(/\s+/).slice(0, 2).join(',')})`); d.remove(); }
    });
    if (transforms.length) rule.append({ prop: 'transform', value: transforms.join(' ') });
  });
  // Chrome 51 understands neither cascade layers nor :where(). Flatten :where()
  // using the standards selector transformer (its contents retain their selectors).
  return result.root.toString();
}
