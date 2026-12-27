import React from 'react';

interface ArticleProseBodyProps {
  content: string[];
}

/** Splits embedded newlines and separates markdown headings from body paragraphs. */
export function expandArticleBlocks(content: string[]): string[] {
  const expanded: string[] = [];
  for (const raw of content) {
    const lines = raw.replace(/\r\n/g, '\n').split('\n');
    let paraBuf: string[] = [];
    const flush = () => {
      if (paraBuf.length > 0) {
        const joined = paraBuf.join(' ').trim();
        if (joined) expanded.push(joined);
        paraBuf = [];
      }
    };
    for (const line of lines) {
      const t = line.trim();
      if (!t) {
        flush();
        continue;
      }
      if (t.startsWith('|')) {
        flush();
        expanded.push(t);
        continue;
      }
      if (t.startsWith('## ') || t.startsWith('### ')) {
        flush();
        expanded.push(t);
        continue;
      }
      paraBuf.push(t);
    }
    flush();
  }
  return groupTableLines(expanded);
}

function groupTableLines(blocks: string[]): string[] {
  const grouped: string[] = [];
  let tableBuf: string[] = [];
  const flushTable = () => {
    if (tableBuf.length > 0) {
      grouped.push(tableBuf.join('\n'));
      tableBuf = [];
    }
  };
  for (const b of blocks) {
    if (b.startsWith('|')) {
      tableBuf.push(b);
    } else {
      flushTable();
      grouped.push(b);
    }
  }
  flushTable();
  return grouped;
}

function ArticleMarkdownTable({ block }: { block: string }) {
  const lines = block
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|'));
  if (lines.length < 2) return <p className="tracking-wide leading-relaxed">{block}</p>;

  const parseRow = (row: string) =>
    row
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());

  const headers = parseRow(lines[0]);
  const bodyRows = lines.slice(1).filter((l) => !/^\|[\s:|-]+\|$/.test(l)).map(parseRow);

  return (
    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#121316]">
      <table className="w-full text-left border-collapse text-xs sm:text-sm font-tech">
        <thead>
          <tr className="border-b border-white/10 bg-white/5 text-[#DFFF00] uppercase tracking-wider">
            {headers.map((h, i) => (
              <th key={i} className="py-3 px-4 font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5 text-[#E3E2E6]">
          {bodyRows.map((cells, rIdx) => (
            <tr key={rIdx} className="hover:bg-white/[0.03]">
              {cells.map((cell, cIdx) => (
                <td key={cIdx} className="py-2.5 px-4">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ArticleProseBody({ content }: ArticleProseBodyProps) {
  const blocks = expandArticleBlocks(content);
  return (
    <div className="space-y-6 text-sm sm:text-base text-[#CBD5E1] leading-relaxed font-sans">
      {blocks.map((block, index) => {
        if (block.startsWith('### ')) {
          return (
            <h3
              key={index}
              className="text-lg sm:text-xl font-scoreboard uppercase tracking-wider text-[#DFFF00] pt-6 pb-1 border-b border-white/10"
            >
              {block.slice(4).trim()}
            </h3>
          );
        }
        if (block.startsWith('## ')) {
          return (
            <h2
              key={index}
              className="text-xl sm:text-2xl font-scoreboard uppercase tracking-wider text-white pt-8 pb-2 border-b border-[#DFFF00]/30"
            >
              {block.slice(3).trim()}
            </h2>
          );
        }
        if (block.trim().startsWith('|') && block.includes('\n')) {
          return <ArticleMarkdownTable key={index} block={block} />;
        }
        return (
          <p key={index} className="tracking-wide leading-relaxed">
            {block}
          </p>
        );
      })}
    </div>
  );
}
