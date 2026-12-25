import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getPlainCodeExplanation, isDiagramOrNonCode } from './plain-code';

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

const inline = (text: string) => {
  const codeSpans: string[] = [];
  const withPlaceholders = text.replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = codeSpans.length;
    codeSpans.push(`<code>${escape(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });
  return escape(withPlaceholders)
    .replace(/==([^=\n]+?)==/g, '<mark class="kw">$1</mark>')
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
  pseudo: 'Pseudocode',
  text: 'Diagram',
};

/** Code without its plain-language side. */
export function codeBlock(code: string, lang: string, copy: string): string {
  const key = lang.trim().toLowerCase();
  return `<div class="code-block"><div class="code-head"><span class="code-lang">${escape(LANG_LABELS[key] ?? lang)}</span><button type="button" class="code-copy" data-copy-code>${copy}</button></div><pre><code>${highlightCode(code.replace(/^\n+|\n+$/g, ''), key)}</code></pre></div>`;
}

export function renderCodeBlock(code: string, rawLang = ''): string {
  const lang = rawLang.trim().toLowerCase();
  const trimmed = code.replace(/^\n+|\n+$/g, '');

  if (isDiagramOrNonCode(trimmed, lang)) {
    const diagramLabel =
      lang === 'text' || lang === 'ascii' || lang === 'diagram'
        ? 'Diagram'
        : lang
          ? (LANG_LABELS[lang] ?? lang.toUpperCase())
          : 'Reference';
    return `<div class="code-block" data-code-kind="diagram"><div class="code-head"><span class="code-lang">${escape(diagramLabel)}</span><button type="button" class="code-copy" data-copy-code>Copy</button></div><pre><code>${escape(trimmed)}</code></pre></div>`;
  }

  const label = LANG_LABELS[lang] ?? (lang ? lang.toUpperCase() : 'Code');
  const highlighted = highlightCode(trimmed, lang);
  const { walkthrough, source } = getPlainCodeExplanation(trimmed, lang);
  const stepsHtml = walkthrough.steps
    .map(
      (step) =>
        `<li><span class="code-plain-step-body"><strong class="code-plain-lead">${inline(step.lead)}</strong> ${inline(step.detail)}</span></li>`,
    )
    .join('');
  const tunablesHtml = walkthrough.tunables
    ? `<p class="code-plain-tunables">${inline(walkthrough.tunables)}</p>`
    : '';

  return `<div class="code-block" data-code-toggleable data-plain-source="${source}"><div class="code-head"><span class="code-lang">${escape(label)}</span><div class="code-head-actions"><div class="code-view-switch" role="group" aria-label="View format for this example"><button type="button" class="code-view-btn" data-block-view="code" aria-pressed="true">Code</button><button type="button" class="code-view-btn" data-block-view="plain" aria-pressed="false">Plain language</button></div><button type="button" class="code-copy" data-copy-code aria-label="Copy source code">Copy</button></div></div><div class="code-plain" data-plain-panel><p class="code-plain-kicker">Plain-language walkthrough</p><p class="code-plain-summary">${inline(walkthrough.summary)}</p><ol class="code-plain-steps">${stepsHtml}</ol>${tunablesHtml}<div class="code-plain-foot"><span class="code-plain-hint" data-plain-hint>Viewing plain language for this example.</span><div class="code-plain-foot-actions"><button type="button" class="code-plain-action" data-code-mode-promote>Use plain language site-wide</button><button type="button" class="code-plain-action" data-block-view="code">Inspect code</button></div></div></div><pre data-code-panel><code>${highlighted}</code></pre></div>`;
}

export function renderMarkdown(markdown: string, renderFence = renderCodeBlock): { html: string; headings: Heading[] } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  const headings: Heading[] = [];
  let i = 0;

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
      const lang = fence[1] ?? '';
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      html.push(renderFence(buf.join('\n'), lang));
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

export function deepDivePath(slug: string): string {
  return resolve(DEEP_LESSONS_DIR, `${slug}.md`);
}

export function hasDeepDive(slug: string): boolean {
  return existsSync(deepDivePath(slug));
}

export function loadDeepDive(slug: string, renderFence = renderCodeBlock): { html: string; headings: Heading[] } | null {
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

/** Remove ==key term== marks, `code` ticks and *emphasis*, for titles, meta descriptions and other plain-text outputs. */
export function stripMarks(text: string): string {
  return text
    .replace(/==([^=\n]+?)==/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*{1,2}([^*\n]+?)\*{1,2}/g, '$1');
}
