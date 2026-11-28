module.exports = {
  plugins: ['only-warn'],
  extends: [
    'xo',
    'xo-typescript/space',
  ],
  rules: {
    'new-cap': 'off',
    'no-await-in-loop': 'off',
    '@typescript-eslint/ban-types': 'off',
    '@typescript-eslint/no-unsafe-call': 'off',
    '@typescript-eslint/naming-convention': 'off',
    '@typescript-eslint/no-unsafe-assignment': 'off',
    '@typescript-eslint/restrict-template-expressions': 'off',
    '@typescript-eslint/keyword-spacing': ['error', {'before': true, 'after': true}],
    '@typescript-eslint/object-curly-spacing': [
      'error',
      'always'
    ]
  },
  ignorePatterns: ['**/*.js'],
  overrides: [
    {
      files: ['**/**.entity.ts'],
      rules: {
        '@typescript-eslint/indent': 'off',
      }
    }
  ]
};
