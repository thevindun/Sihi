import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'dist/', 'test-output/', 'mobile/node_modules/', 'mobile/.expo/', 'mobile/dist/'] },
  js.configs.recommended,
  {
    files: ['extension/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.webextensions } },
  },
  {
    files: ['extension/content/**/*.js'],
    languageOptions: { sourceType: 'script' },
  },
  {
    files: ['tests/**/*.js', 'scripts/**/*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, ...globals.webextensions } },
  },
  {
    files: ['mobile/src/*.js', 'mobile/index.js'],
    plugins: { 'react-hooks': hooks },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } }, globals: { ...globals.browser } },
    rules: { ...hooks.configs.recommended.rules },
  },
  { files: ['mobile/metro.config.js'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  { rules: { eqeqeq: 'error', 'prefer-const': 'error', 'no-var': 'error' } },
];
