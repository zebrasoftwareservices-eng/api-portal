// SPDX-License-Identifier: Apache-2.0
// Rejects hex colours, px radii and font-family literals in component source.
// styles.css defines the tokens. Tests may quote colours.

export const tokenLiteralRestrictions = {
  'no-restricted-syntax': [
    'error',
    {
      selector:
        'Literal[value=/#[0-9a-fA-F]{6}(?![0-9a-fA-F])|#[0-9a-fA-F]{8}(?![0-9a-fA-F])/]',
      message: 'Use a colour design token instead of a hex colour.',
    },
    {
      selector: 'Literal[value=/^#[0-9a-fA-F]{3,4}$/]',
      message: 'Use a colour design token instead of a hex colour.',
    },
    {
      selector:
        'TemplateElement[value.raw=/#[0-9a-fA-F]{6}(?![0-9a-fA-F])|#[0-9a-fA-F]{8}(?![0-9a-fA-F])/]',
      message: 'Use a colour design token instead of a hex colour.',
    },
    {
      selector: 'Literal[value=/border-radius\\s*:\\s*\\d+px/i]',
      message: 'Use the radius token instead of a px radius.',
    },
    {
      selector: 'TemplateElement[value.raw=/border-radius\\s*:\\s*\\d+px/i]',
      message: 'Use the radius token instead of a px radius.',
    },
    {
      selector: "Property[key.name='borderRadius'] Literal[value=/\\d+px/]",
      message: 'Use the radius token instead of a px radius.',
    },
    {
      selector: "Property[key.name='borderRadius'] TemplateElement[value.raw=/\\d+px/]",
      message: 'Use the radius token instead of a px radius.',
    },
    {
      selector: 'Literal[value=/font-family\\s*:/i]',
      message: 'Use a font token instead of a font-family literal.',
    },
    {
      selector: 'TemplateElement[value.raw=/font-family\\s*:/i]',
      message: 'Use a font token instead of a font-family literal.',
    },
    {
      selector: "Property[key.name='fontFamily'] > Literal",
      message: 'Use a font token instead of a font-family literal.',
    },
  ],
};
