const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (char) => `&#${String(char.charCodeAt(0))};`);

const typeToken =
  /('(?:[^'\\]|\\.)*'|`[^`]*`)|\b(string|number|boolean|null|undefined)\b|\b(readonly)\b|(?<![\w$])(-?\d+(?:\.\d+)?|true|false)(?![\w$])|([|&;:?()[\]{}])/g;
const typeClasses = ['code-string', 'code-type', 'code-keyword', 'code-literal', 'code-punct'];

const highlightType = (type: string): string => {
  let html = '';
  let position = 0;

  for (const token of type.matchAll(typeToken)) {
    const group = token.slice(1).findIndex((part) => part !== undefined);

    html += `${escapeHtml(type.slice(position, token.index))}<span class="${typeClasses[group]!}">${escapeHtml(token[0])}</span>`;
    position = token.index + token[0].length;
  }

  return html + escapeHtml(type.slice(position));
};

export { escapeHtml, highlightType };
