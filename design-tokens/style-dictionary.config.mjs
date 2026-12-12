import StyleDictionary from 'style-dictionary';

const toCamelCase = (parts) =>
  parts
    .map((p, i) => (i === 0 ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join('')
    .replace(/[-_](.)/g, (_, c) => c.toUpperCase());

const toColorLiteral = (hex) => {
  const clean = hex.replace('#', '').toUpperCase();
  const argb = clean.length === 6 ? `FF${clean}` : clean;
  return `Color(0x${argb})`;
};

StyleDictionary.registerFormat({
  name: 'footballclips/compose-object',
  format: ({ dictionary }) => {
    const colorLines = [];
    const dpLines = [];
    for (const token of dictionary.allTokens) {
      const name = toCamelCase(token.path);
      if (token.$type === 'color') {
        colorLines.push(`    val ${name} = ${toColorLiteral(token.$value)}`);
      } else if (token.$type === 'dimension') {
        const numeric = String(token.$value).replace('px', '');
        dpLines.push(`    val ${name} = ${numeric}.dp`);
      }
    }
    return [
      '// GENERATED FILE — DO NOT EDIT DIRECTLY. Run: cd design-tokens && npm run build',
      'package com.dirzaaulia.footballclips.ui.theme',
      '',
      'import androidx.compose.ui.graphics.Color',
      'import androidx.compose.ui.unit.dp',
      '',
      'object DesignTokens {',
      ...colorLines,
      ...dpLines,
      '}',
      '',
    ].join('\n');
  },
});

const sd = new StyleDictionary({
  source: ['theme.tokens.json'],
  platforms: {
    css: {
      transformGroup: 'css',
      buildPath: '../web/src/styles/',
      files: [
        {
          destination: 'design-tokens.css',
          format: 'css/variables',
        },
      ],
    },
    compose: {
      transforms: ['name/camel'],
      buildPath: '../composeApp/src/commonMain/kotlin/com/dirzaaulia/footballclips/ui/theme/',
      files: [
        {
          destination: 'DesignTokens.kt',
          format: 'footballclips/compose-object',
        },
      ],
    },
  },
});

await sd.buildAllPlatforms();
