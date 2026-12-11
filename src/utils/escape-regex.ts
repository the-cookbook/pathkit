const specialCharacter = /[$()*+.?[\\\]^{|}]/;
const specialCharacters = new RegExp(specialCharacter.source, 'g');

// Escape regex special characters in a string
const escapeRegex = (str: string): string =>
  specialCharacter.test(str) ? str.replace(specialCharacters, '\\$&') : str;

export default escapeRegex;
