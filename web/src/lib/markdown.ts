import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface Heading {
  level: 2 | 3;
  id: string;
  text: string;
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** A mark is a term to remember, or a longer phrase that carries the point of its paragraph. Chinese and Japanese have no spaces to count. */
export const isPhrase = (words: string) =>
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(words) ? words.length > 9 : words.trim().split(/\s+/).length > 3;

const inline = (text: string) => {
  const codeSpans: string[] = [];
  const withPlaceholders = text.replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = codeSpans.length;
    codeSpans.push(`<code>${escape(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });
  return escape(withPlaceholders)
    .replace(/==([^=\n]+?)==/g, (_m, words: string) => `<mark class="${isPhrase(words) ? 'kw kw-phrase' : 'kw'}">${words}</mark>`)
    .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\s][^*]*?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\u0000CODE(\d+)\u0000/g, (_m, i: string) => codeSpans[Number(i)]);
};

const KEYWORDS = new Set([
  'fn', 'let', 'var', 'const', 'mut', 'if', 'else', 'elif', 'for', 'while', 'loop', 'return', 'break', 'continue',
  'struct', 'class', 'enum', 'typedef', 'using', 'namespace', 'template', 'typename', 'void', 'auto', 'static',
  'inline', 'constexpr', 'override', 'virtual', 'public', 'private', 'protected', 'new', 'delete', 'this',
  'function', 'async', 'await', 'export', 'import', 'from', 'def', 'in', 'not', 'and', 'or', 'pass', 'true',
  'false', 'null', 'nullptr', 'None', 'uniform', 'varying', 'layout', 'binding', 'location', 'workgroup',
  'storage', 'read', 'read_write', 'compute', 'vertex', 'fragment', 'builtin', 'workgroup_size', 'repeat',
  'switch', 'case', 'default', 'try', 'catch', 'throw', 'sizeof', 'alignas', 'restrict',
]);

const TYPES = new Set([
  'int', 'uint', 'float', 'double', 'bool', 'char', 'short', 'long', 'size_t', 'uint8_t', 'uint16_t', 'uint32_t',
  'uint64_t', 'int32_t', 'int64_t', 'f32', 'f16', 'i32', 'u32', 'vec2', 'vec3', 'vec4', 'vec2f', 'vec3f', 'vec4f',
  'vec3u', 'ivec2', 'ivec3', 'uvec3', 'mat3', 'mat4', 'sampler2D', 'array', 'atomic', 'Float32Array', 'Uint32Array',
  'Uint8Array', 'Int32Array', 'Vector2', 'Vector3', 'FVector', 'Quaternion', 'Rigidbody', 'Buffer',
]);

const TOKEN_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#(?![a-zA-Z0-9_]*\s*\()[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@\w+|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?[fu]?\b|\b[A-Za-z_]\w*\b)/g;

function highlightCode(source: string, lang: string): string {
  const isPython = lang === 'py' || lang === 'python';
  let out = '';
  let last = 0;
  for (const match of source.matchAll(TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > last) out += escape(source.slice(last, idx));
    const tok = match[0];
    if (tok.startsWith('//') || tok.startsWith('/*') || (tok.startsWith('#') && (isPython || !/^#\s*(include|define|version|pragma|if|endif)\b/.test(tok)))) {
      out += `<span class="tok-cmt">${escape(tok)}</span>`;
    } else if (tok.startsWith('"') || tok.startsWith("'")) {
      out += `<span class="tok-str">${escape(tok)}</span>`;
    } else if (tok.startsWith('@') || tok.startsWith('#')) {
      out += `<span class="tok-kw">${escape(tok)}</span>`;
    } else if (/^(?:0x|\d)/.test(tok)) {
      out += `<span class="tok-num">${escape(tok)}</span>`;
    } else if (KEYWORDS.has(tok)) {
      out += `<span class="tok-kw">${escape(tok)}</span>`;
    } else if (TYPES.has(tok)) {
      out += `<span class="tok-type">${escape(tok)}</span>`;
    } else {
      const nextChar = source[idx + tok.length];
      if (nextChar === '(') out += `<span class="tok-fn">${escape(tok)}</span>`;
      else out += escape(tok);
    }
    last = idx + tok.length;
  }
  if (last < source.length) out += escape(source.slice(last));
  return out;
}

const LANG_LABELS: Record<string, string> = {
  c: 'C',
  cpp: 'C++',
  'c++': 'C++',
  cs: 'C#',
  csharp: 'C#',
  glsl: 'GLSL',
  wgsl: 'WGSL',
  hlsl: 'HLSL',
  js: 'JavaScript',
  ts: 'TypeScript',
  py: 'Python',
  python: 'Python',
  gdscript: 'GDScript',
  html: 'HTML',
  sh: 'Shell',
};

/** A block of code. `plain` says in Markdown what the code does, and adds a switch between the two. */
export function renderCodeBlock(
  code: string,
  lang = '',
  plain = '',
  t = { code: 'Code', pseudocode: 'Pseudocode', copy: 'Copy' },
): string {
  const source = code.replace(/^\n+|\n+$/g, '');
  // Diagrams, tables and output. They have no language to name and no words to color.
  const isText = lang === 'text';
  const label = isText ? '' : lang === 'pseudo' ? t.pseudocode : lang ? (LANG_LABELS[lang] ?? lang) : t.code;
  const view = plain
    ? '<div class="code-view" role="group" aria-label="Show this as"><button type="button" data-code-view="code" aria-pressed="true">Code</button><button type="button" data-code-view="plain" aria-pressed="false">Plain language</button></div>'
    : '';
  const words = plain ? `<div class="code-plain prose">${renderMarkdown(plain).html}</div>` : '';
  return `<div class="code-block"><div class="code-head"><span>${escape(label)}</span>${view}<button type="button" class="code-copy" data-copy-code>${t.copy}</button></div>${words}<pre><code>${isText ? escape(source) : highlightCode(source, lang)}</code></pre></div>`;
}

export function renderMarkdown(markdown: string, renderFence = renderCodeBlock): { html: string; headings: Heading[] } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  const headings: Heading[] = [];
  let i = 0;

  /** The lines of the fenced block that opens at line i. */
  const fenced = () => {
    const start = ++i;
    while (i < lines.length && !lines[i].startsWith('```')) i++;
    return lines.slice(start, i++).join('\n');
  };

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    const fence = line.match(/^```([\w+-]*)\s*$/);
    if (fence) {
      const code = fenced();
      while (lines[i]?.trim() === '') i++;
      // A ```plain block right after the code says in words what the code does.
      const plain = lines[i]?.trim() === '```plain' ? fenced() : '';
      html.push(renderFence(code, fence[1], plain));
      continue;
    }

    // Headings
    const heading = line.match(/^(#{2,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length as 2 | 3;
      const text = heading[2].trim();
      const id = slugify(text);
      headings.push({ level, id, text });
      html.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      html.push('<hr />');
      i++;
      continue;
    }

    // Blockquote / Callout
    if (line.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        qLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      const alert = qLines[0]?.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING)\]\s*(.*)$/i);
      if (alert) {
        const kind = alert[1].toLowerCase();
        const title = alert[2] || alert[1][0].toUpperCase() + alert[1].slice(1).toLowerCase();
        const body = qLines.slice(1).join('\n').trim();
        html.push(
          `<aside class="callout callout-${kind}"><p class="callout-title">${escape(title)}</p>${body ? `<p>${inline(body)}</p>` : ''}</aside>`,
        );
      } else {
        html.push(`<blockquote><p>${inline(qLines.join(' '))}</p></blockquote>`);
      }
      continue;
    }

    // Pipe table
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());
      const header = parseRow(line);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        bodyRows.push(parseRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${header.map((cell) => `<th>${inline(cell)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      html.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && (/^[-*]\s+/.test(lines[i]) || (items.length > 0 && /^\s{2,}\S/.test(lines[i])))) {
        if (/^[-*]\s+/.test(lines[i])) items.push(lines[i].replace(/^[-*]\s+/, ''));
        else items[items.length - 1] += ` ${lines[i].trim()}`;
        i++;
      }
      html.push(`<ul>${items.map((item) => `<li>${inline(item)}</li>`).join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && (/^\d+\.\s+/.test(lines[i]) || (items.length > 0 && /^\s{2,}\S/.test(lines[i])))) {
        if (/^\d+\.\s+/.test(lines[i])) items.push(lines[i].replace(/^\d+\.\s+/, ''));
        else items[items.length - 1] += ` ${lines[i].trim()}`;
        i++;
      }
      html.push(`<ol>${items.map((item) => `<li>${inline(item)}</li>`).join('')}</ol>`);
      continue;
    }

    // Paragraph
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith('```') &&
      !lines[i].startsWith('#') &&
      !lines[i].startsWith('>') &&
      !/^[-*]\s+/.test(lines[i]) &&
      !/^\d+\.\s+/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i++;
    }
    html.push(`<p>${inline(para.join(' '))}</p>`);
  }

  return { html: html.join('\n'), headings };
}

const DEEP_LESSONS_DIR = resolve('../data/lessons');
const TRANSLATED_DEEP_DIR = resolve('../data/translations');

export function deepDivePath(slug: string, language?: string): string {
  if (language && language !== 'en') {
    const translated = resolve(TRANSLATED_DEEP_DIR, language, 'deep-dives', `${slug}.md`);
    if (existsSync(translated)) return translated;
  }
  return resolve(DEEP_LESSONS_DIR, `${slug}.md`);
}

export function loadDeepDive(
  slug: string,
  renderFence = renderCodeBlock,
  language?: string,
): { html: string; headings: Heading[] } | null {
  if (language && language !== 'en') {
    const translated = resolve(TRANSLATED_DEEP_DIR, language, 'deep-dives', `${slug}.md`);
    if (!existsSync(translated)) return null;
    return renderMarkdown(readFileSync(translated, 'utf8'), renderFence);
  }
  const path = deepDivePath(slug);
  if (!existsSync(path)) return null;
  const source = readFileSync(path, 'utf8');
  return renderMarkdown(source, renderFence);
}

/** Splits a dense paragraph of independent failure modes into scannable sentences/bullets. */
export function splitIntoBullets(text: string): string[] {
  const sentences = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)]
    .map((part) => part.segment.trim())
    .filter(Boolean);
  // Group short follow-up sentences that start with pronouns/connectors with the previous bullet.
  const bullets: string[] = [];
  for (const sentence of sentences) {
    if (
      bullets.length > 0 &&
      /^(It|This|That|They|These|Those|There|Here|Instead|Otherwise|In one|Same)\b/.test(sentence)
    ) {
      bullets[bullets.length - 1] += ` ${sentence}`;
    } else {
      bullets.push(sentence);
    }
  }
  return bullets;
}

/** Inline-only render for short plain fields (lesson.text, taglines): code spans, bold, links and ==key terms==. */
export function renderInline(text: string): string {
  return inline(text);
}

const IDEAS = ['a', 'b', 'c'];

/** The paragraphs of a lesson. Every term gets the next of three colors, and keeps it where it is marked again. */
export function renderParagraphs(text: string): string[] {
  const seen = new Map<string, string>();
  return text.split(/\n+/).map((paragraph) =>
    renderInline(paragraph).replace(/<mark class="kw">([^<]+)/g, (_m, term: string) => {
      const key = term.toLowerCase();
      if (!seen.has(key)) seen.set(key, IDEAS[seen.size % IDEAS.length]);
      return `<mark class="kw kw-${seen.get(key)}">${term}`;
    }),
  );
}

/** Remove ==key term== marks, `code` ticks and *emphasis*, for titles, meta descriptions and other plain-text outputs. */
export function stripMarks(text: string): string {
  return text
    .replace(/==([^=\n]+?)==/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*{1,2}([^*\n]+?)\*{1,2}/g, '$1');
}
