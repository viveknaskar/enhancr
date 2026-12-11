/** Colors are CSS variables (see index.css) so increased contrast can adjust them. */
const token = (name) => `var(--${name})`;

module.exports = {
  content: [
    './src/**/*.{html,js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: token('canvas'),
        panel: token('panel'),
        field: token('field'),
        raised: token('raised'),
        'raised-hover': token('raised-hover'),
        selected: token('selected'),
        line: token('line'),
        ink: token('ink'),
        'ink-2': token('ink-2'),
        'ink-3': token('ink-3'),
        accent: token('accent'),
        'accent-hover': token('accent-hover'),
        'accent-ink': token('accent-ink'),
      },
    },
  },
  plugins: [
    // Touch screens, where controls need larger targets.
    ({ addVariant }) => addVariant('coarse', '@media (pointer: coarse)'),
  ],
};
