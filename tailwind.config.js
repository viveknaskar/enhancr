module.exports = {
  content: [
    './src/**/*.{html,js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [
    // Touch screens, where controls need larger targets.
    ({ addVariant }) => addVariant('coarse', '@media (pointer: coarse)'),
  ],
};