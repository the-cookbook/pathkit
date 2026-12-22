import type { Span } from './locate';
import type { Piece } from './pattern';

const colors = 6;

const tone = (index: number): string => `p${String(index % colors)}`;

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (char) => `&#${String(char.charCodeAt(0))};`);

const codeToken =
  /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`)|\b(string|number|boolean|null|undefined)\b|\b(readonly)\b|(?<![\w$])(-?\d+(?:\.\d+)?|true|false)(?![\w$])|([|&;:?,()[\]{}])/g;
const codeClasses = ['code-string', 'code-type', 'code-keyword', 'code-literal', 'code-punct'];

const highlightCode = (code: string): string => {
  let html = '';
  let position = 0;

  for (const token of code.matchAll(codeToken)) {
    const group = token.slice(1).findIndex((part) => part !== undefined);

    html += `${escapeHtml(code.slice(position, token.index))}<span class="${codeClasses[group]!}">${escapeHtml(token[0])}</span>`;
    position = token.index + token[0].length;
  }

  return html + escapeHtml(code.slice(position));
};

const renderPieces = (text: string, pieces: readonly Piece[]): string =>
  pieces
    .map(({ role, start, end, param }) => {
      const classes = param === undefined ? `tok tok-${role}` : `tok tok-${role} ${tone(param)}`;

      return `<span class="${classes}">${escapeHtml(text.slice(start, end))}</span>`;
    })
    .join('');

const renderSpans = (text: string, spans: readonly Span[] | undefined): string => {
  let html = '';
  let position = 0;

  for (const { param, start, end } of spans ?? []) {
    html += `${escapeHtml(text.slice(position, start))}<mark class="value-mark ${tone(param)}">${escapeHtml(text.slice(start, end))}</mark>`;
    position = end;
  }

  return html + escapeHtml(text.slice(position));
};

export { escapeHtml, highlightCode, renderPieces, renderSpans, tone };
