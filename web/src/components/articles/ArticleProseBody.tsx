import React from 'react';

interface ArticleProseBodyProps {
  content: string[];
}

export default function ArticleProseBody({ content }: ArticleProseBodyProps) {
  return (
    <div className="space-y-6 text-sm sm:text-base text-[#CBD5E1] leading-relaxed font-sans">
      {content.map((paragraph, index) => {
        if (paragraph.startsWith('### ')) {
          return (
            <h3
              key={index}
              className="text-lg sm:text-xl font-scoreboard uppercase tracking-wider text-[#DFFF00] pt-6 pb-1 border-b border-white/10"
            >
              {paragraph.replace('### ', '')}
            </h3>
          );
        }
        if (paragraph.startsWith('## ')) {
          return (
            <h2
              key={index}
              className="text-xl sm:text-2xl font-scoreboard uppercase tracking-wider text-white pt-8 pb-2 border-b border-[#DFFF00]/30"
            >
              {paragraph.replace('## ', '')}
            </h2>
          );
        }
        return (
          <p key={index} className="tracking-wide leading-relaxed">
            {paragraph}
          </p>
        );
      })}
    </div>
  );
}
