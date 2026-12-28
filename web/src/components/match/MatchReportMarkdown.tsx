'use client';

import React from 'react';
import ReactMarkdown, { Components } from 'react-markdown';

interface MatchReportMarkdownProps {
  content: string;
}

const markdownComponents: Components = {
  h2: ({ children }) => (
    <h2 className="font-scoreboard text-xl sm:text-2xl uppercase tracking-wide text-white pt-4 pb-1.5 border-b border-white/10 first:pt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="font-scoreboard text-base sm:text-lg uppercase tracking-wider text-[#DFFF00] pt-3 pb-1">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="font-sans text-sm sm:text-[15px] text-white/85 leading-7">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 space-y-1.5 font-sans text-sm text-white/80 leading-6 marker:text-[#DFFF00]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 space-y-1.5 font-sans text-sm text-white/80 leading-6 marker:text-[#DFFF00]">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  strong: ({ children }) => <strong className="font-bold text-white">{children}</strong>,
  em: ({ children }) => <em className="italic text-white/70">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-[#DFFF00]/60 pl-4 py-1 text-white/75 italic bg-white/[0.03] rounded-r-lg">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-white/10 my-4" />,
  table: ({ children }) => (
    <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A0C]">
      <table className="w-full text-left border-collapse text-xs sm:text-sm font-sans">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="py-2.5 px-3 font-bold text-[#DFFF00] bg-white/5 border-b border-white/10 text-xs uppercase tracking-wider">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="py-2 px-3 text-white/80 border-b border-white/5">
      {children}
    </td>
  ),
};

export default function MatchReportMarkdown({ content }: MatchReportMarkdownProps) {
  return (
    <div className="space-y-3.5 max-w-3xl">
      <ReactMarkdown components={markdownComponents}>{content}</ReactMarkdown>
    </div>
  );
}
