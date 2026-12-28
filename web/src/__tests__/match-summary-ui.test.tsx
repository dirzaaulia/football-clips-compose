import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import MatchReportMarkdown from '@/components/match/MatchReportMarkdown';
import MatchTacticalIntelligenceFooter from '@/components/match/MatchTacticalIntelligenceFooter';

describe('MatchReportMarkdown', () => {
  it('renders headings, paragraphs, bold text, and bullet lists with explicit classes and no unused prose class', () => {
    const md = [
      '## Key Story',
      '',
      'Aston Villa beat **Leeds United** 2-0 at Villa Park.',
      '',
      '### Turning Points',
      '',
      '- Opening goal before halftime',
      '- Late second goal sealed the result',
    ].join('\n');

    const html = renderToStaticMarkup(<MatchReportMarkdown content={md} />);
    expect(html).not.toContain('prose-invert');
    expect(html).toContain('font-scoreboard');
    expect(html).toContain('Key Story');
    expect(html).toContain('Turning Points');
    expect(html).toContain('list-disc');
    expect(html).toContain('<strong class="font-bold text-white">Leeds United</strong>');
    expect(html).toContain('Opening goal before halftime');
  });
});

describe('MatchTacticalIntelligenceFooter Match Summary card', () => {
  it('renders headline, summary, and all key_points bullets', () => {
    const html = renderToStaticMarkup(
      <MatchTacticalIntelligenceFooter
        homeTeam="Aston Villa"
        awayTeam="Leeds United"
        homeColor="#7098F8"
        awayColor="#38BDF8"
        aiBrief={{
          source: 'ai_tactical_brief',
          headline: 'Aston Villa 2-0 Leeds United: Home Victory',
          summary: 'Aston Villa defeated Leeds United 2-0 in front of a home crowd.',
          key_points: [
            'Villa created 1.44 est. xG vs Leeds 0.81',
            'Home side controlled key attacking zones',
            'Nicolas Jackson opened the scoring',
          ],
          generated_at: '2026-12-28T07:30:31Z',
        }}
      />,
    );

    expect(html).toContain('Match Analysis');
    expect(html).toContain('Aston Villa 2-0 Leeds United: Home Victory');
    expect(html).toContain('Aston Villa defeated Leeds United 2-0 in front of a home crowd.');
    expect(html).toContain('Villa created 1.44 est. xG vs Leeds 0.81');
    expect(html).toContain('Home side controlled key attacking zones');
    expect(html).toContain('Nicolas Jackson opened the scoring');
    expect(html).toContain('border-l-[#DFFF00]');
  });
});
