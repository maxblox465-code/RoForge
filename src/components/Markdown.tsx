import { useMemo, useState } from 'react';
import { Icon } from './Icons';
import { copyToClipboard } from '../lib/media';

/** Lightweight markdown renderer: headings, lists, bold, inline code, code fences. */
export function Markdown({ text }: { text: string }) {
  const blocks = useMemo(() => splitBlocks(text), [text]);
  return (
    <div className="md">
      {blocks.map((block, index) =>
        block.type === 'code' ? (
          <CodeBlock key={index} language={block.language} code={block.content} />
        ) : (
          <Prose key={index} content={block.content} />
        ),
      )}
    </div>
  );
}

type Block = { type: 'prose'; content: string } | { type: 'code'; language: string; content: string };

function splitBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const fence = /```([a-zA-Z0-9+#._-]*)\n?([\s\S]*?)```/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(text))) {
    if (match.index > last) blocks.push({ type: 'prose', content: text.slice(last, match.index) });
    blocks.push({ type: 'code', language: (match[1] || 'text').toLowerCase(), content: match[2].replace(/\s+$/, '') });
    last = match.index + match[0].length;
  }
  if (last < text.length) blocks.push({ type: 'prose', content: text.slice(last) });
  return blocks.filter((b) => b.type === 'code' || b.content.trim().length > 0);
}

function Prose({ content }: { content: string }) {
  const lines = content.split('\n');
  const nodes: React.ReactNode[] = [];
  let list: string[] = [];
  let ordered = false;

  const flush = () => {
    if (!list.length) return;
    const items = list.map((item, i) => <li key={i}>{inline(item)}</li>);
    nodes.push(ordered ? <ol key={`l${nodes.length}`}>{items}</ol> : <ul key={`l${nodes.length}`}>{items}</ul>);
    list = [];
  };

  lines.forEach((raw, index) => {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) {
      flush();
      return;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      const level = Math.min(4, heading[1].length + 2);
      const Tag = (`h${level}` as unknown) as 'h3';
      nodes.push(<Tag key={`h${index}`}>{inline(heading[2])}</Tag>);
      return;
    }
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    if (bullet) {
      if (ordered && list.length) flush();
      ordered = false;
      list.push(bullet[1]);
      return;
    }
    const numbered = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
    if (numbered) {
      if (!ordered && list.length) flush();
      ordered = true;
      list.push(numbered[2]);
      return;
    }
    if (/^>\s?/.test(line)) {
      flush();
      nodes.push(<blockquote key={`q${index}`}>{inline(line.replace(/^>\s?/, ''))}</blockquote>);
      return;
    }
    if (/^([-*_]\s*){3,}$/.test(line.trim())) {
      flush();
      nodes.push(<hr key={`hr${index}`} />);
      return;
    }
    flush();
    nodes.push(<p key={`p${index}`}>{inline(line)}</p>);
  });
  flush();
  return <>{nodes}</>;
}

function inline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*]+\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith('**')) parts.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    else if (token.startsWith('`')) parts.push(<code className="inline" key={key++}>{token.slice(1, -1)}</code>);
    else if (token.startsWith('*')) parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (link) {
        parts.push(
          <a key={key++} href={link[2]} target="_blank" rel="noreferrer noopener">
            {link[1]}
          </a>,
        );
      } else parts.push(token);
    }
    last = match.index + token.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const LUAU_KEYWORDS = new Set([
  'local', 'function', 'end', 'if', 'then', 'else', 'elseif', 'for', 'while', 'do', 'return', 'break',
  'continue', 'and', 'or', 'not', 'nil', 'true', 'false', 'in', 'repeat', 'until', 'export', 'type',
  'typeof', 'self', 'const', 'let', 'new', 'class', 'extends', 'import', 'from', 'await', 'async',
  'def', 'elif', 'None', 'True', 'False', 'public', 'private', 'void', 'string', 'number', 'boolean',
]);

function highlight(code: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex =
    /(--\[\[[\s\S]*?\]\]|--[^\n]*|\/\/[^\n]*|#[^\n]*)|("""[\s\S]*?"""|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|([{}()[\]=+\-*/%<>~^#&|!?:;,.])/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(code))) {
    if (match.index > last) tokens.push(code.slice(last, match.index));
    const [full, comment, str, num, word, op] = match;
    if (comment) tokens.push(<span className="tok-com" key={key++}>{full}</span>);
    else if (str) tokens.push(<span className="tok-str" key={key++}>{full}</span>);
    else if (num) tokens.push(<span className="tok-num" key={key++}>{full}</span>);
    else if (word) {
      const isCall = /^\s*\(/.test(code.slice(match.index + full.length));
      if (LUAU_KEYWORDS.has(word)) tokens.push(<span className="tok-key" key={key++}>{full}</span>);
      else if (isCall) tokens.push(<span className="tok-fn" key={key++}>{full}</span>);
      else tokens.push(full);
    } else if (op) tokens.push(<span className="tok-op" key={key++}>{full}</span>);
    last = match.index + full.length;
  }
  if (last < code.length) tokens.push(code.slice(last));
  return tokens;
}

export function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  const lines = code.split('\n');
  const heavy = code.length > 20000;

  return (
    <div className="code-block">
      <div className="code-head">
        <span>{language || 'luau'}</span>
        <span className="row" style={{ gap: 6 }}>
          <span style={{ color: 'var(--text-faint)' }}>{lines.length} lines</span>
          <button
            type="button"
            className="btn ghost sm"
            onClick={async () => {
              await copyToClipboard(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
          >
            <Icon name={copied ? 'check' : 'copy'} size={14} /> {copied ? 'Copied' : 'Copy'}
          </button>
        </span>
      </div>
      <pre>
        <code>{heavy ? code : highlight(code)}</code>
      </pre>
    </div>
  );
}
