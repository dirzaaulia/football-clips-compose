export interface BroadcasterDirectoryEntry {
  countryCode: string;
  countryName: string;
  flag: string;
  competitions: {
    competitionName: string;
    competitionCode: string;
    broadcasterName: string;
    platformType: 'Streaming & TV' | 'OTT Streaming' | 'Free-to-Air' | 'Linear Cable';
    officialWebsite: string;
    commentaryLanguages: string[];
  }[];
}

export const TOP_BROADCASTER_REGIONS: BroadcasterDirectoryEntry[] = [
  {
    countryCode: 'US',
    countryName: 'United States',
    flag: 'US',
    competitions: [
      { competitionName: 'UEFA Champions & Europa League', competitionCode: 'CL', broadcasterName: 'CBS Sports / Paramount+', platformType: 'Streaming & TV', officialWebsite: 'https://www.paramountplus.com', commentaryLanguages: ['English', 'Spanish'] },
      { competitionName: 'Premier League', competitionCode: 'PL', broadcasterName: 'NBC Sports & Peacock', platformType: 'Streaming & TV', officialWebsite: 'https://www.peacocktv.com', commentaryLanguages: ['English', 'Spanish'] },
      { competitionName: 'La Liga, Bundesliga & FA Cup', competitionCode: 'PD', broadcasterName: 'ESPN+ / ABC', platformType: 'OTT Streaming', officialWebsite: 'https://plus.espn.com', commentaryLanguages: ['English', 'Spanish'] },
      { competitionName: 'Serie A & Coppa Italia', competitionCode: 'SA', broadcasterName: 'CBS Sports / Paramount+', platformType: 'OTT Streaming', officialWebsite: 'https://www.paramountplus.com', commentaryLanguages: ['English', 'Italian'] },
      { competitionName: 'Major League Soccer', competitionCode: 'MLS', broadcasterName: 'Apple TV (MLS Season Pass)', platformType: 'OTT Streaming', officialWebsite: 'https://tv.apple.com', commentaryLanguages: ['English', 'Spanish', 'French'] },
      { competitionName: 'CONMEBOL Libertadores & Sudamericana', competitionCode: 'LIB', broadcasterName: 'beIN Sports USA', platformType: 'Streaming & TV', officialWebsite: 'https://www.beinsports.com/us', commentaryLanguages: ['English', 'Spanish'] },
    ],
  },
  {
    countryCode: 'GB',
    countryName: 'United Kingdom',
    flag: 'GB',
    competitions: [
      { competitionName: 'UEFA Champions & Europa League', competitionCode: 'CL', broadcasterName: 'TNT Sports & discovery+', platformType: 'Streaming & TV', officialWebsite: 'https://www.discoveryplus.com/gb', commentaryLanguages: ['English'] },
      { competitionName: 'Premier League & EFL Carabao Cup', competitionCode: 'PL', broadcasterName: 'Sky Sports & TNT Sports', platformType: 'Streaming & TV', officialWebsite: 'https://www.skysports.com', commentaryLanguages: ['English'] },
      { competitionName: 'La Liga', competitionCode: 'PD', broadcasterName: 'Premier Sports & ITV', platformType: 'Streaming & TV', officialWebsite: 'https://www.premiersports.com', commentaryLanguages: ['English'] },
      { competitionName: 'Emirates FA Cup', competitionCode: 'FAC', broadcasterName: 'BBC & ITV Sport', platformType: 'Free-to-Air', officialWebsite: 'https://www.bbc.co.uk/sport', commentaryLanguages: ['English'] },
      { competitionName: 'Serie A & Ligue 1', competitionCode: 'SA', broadcasterName: 'TNT Sports', platformType: 'Streaming & TV', officialWebsite: 'https://www.tntsports.co.uk', commentaryLanguages: ['English'] },
    ],
  },
  {
    countryCode: 'ID',
    countryName: 'Indonesia',
    flag: 'ID',
    competitions: [
      { competitionName: 'UEFA Champions & Europa League', competitionCode: 'CL', broadcasterName: 'beIN Sports & Vidio', platformType: 'Streaming & TV', officialWebsite: 'https://www.vidio.com', commentaryLanguages: ['Indonesian', 'English'] },
      { competitionName: 'Premier League', competitionCode: 'PL', broadcasterName: 'Vidio & SCTV', platformType: 'Streaming & TV', officialWebsite: 'https://www.vidio.com', commentaryLanguages: ['Indonesian', 'English'] },
      { competitionName: 'La Liga & FA Cup', competitionCode: 'PD', broadcasterName: 'beIN Sports', platformType: 'OTT Streaming', officialWebsite: 'https://connect-id.beinsports.com', commentaryLanguages: ['Indonesian', 'English'] },
      { competitionName: 'Serie A', competitionCode: 'SA', broadcasterName: 'Vidio', platformType: 'OTT Streaming', officialWebsite: 'https://www.vidio.com', commentaryLanguages: ['Indonesian', 'English'] },
      { competitionName: 'BRI Super League (Liga 1)', competitionCode: 'IDN', broadcasterName: 'Indosiar & Vidio', platformType: 'Streaming & TV', officialWebsite: 'https://www.vidio.com', commentaryLanguages: ['Indonesian'] },
      { competitionName: 'Saudi Pro League', competitionCode: 'SPL', broadcasterName: 'SPOTV & Vision+', platformType: 'OTT Streaming', officialWebsite: 'https://www.visionplus.id', commentaryLanguages: ['Indonesian', 'English'] },
    ],
  },
  {
    countryCode: 'ES',
    countryName: 'Spain',
    flag: 'ES',
    competitions: [
      { competitionName: 'La Liga', competitionCode: 'PD', broadcasterName: 'Movistar+ & DAZN', platformType: 'Streaming & TV', officialWebsite: 'https://www.dazn.com', commentaryLanguages: ['Spanish'] },
      { competitionName: 'UEFA Champions League', competitionCode: 'CL', broadcasterName: 'Movistar Liga de Campeones', platformType: 'Linear Cable', officialWebsite: 'https://www.movistar.es', commentaryLanguages: ['Spanish'] },
      { competitionName: 'Copa del Rey', competitionCode: 'CDR', broadcasterName: 'RTVE & Movistar+', platformType: 'Free-to-Air', officialWebsite: 'https://www.rtve.es', commentaryLanguages: ['Spanish'] },
      { competitionName: 'Premier League', competitionCode: 'PL', broadcasterName: 'DAZN Spain', platformType: 'OTT Streaming', officialWebsite: 'https://www.dazn.com', commentaryLanguages: ['Spanish'] },
    ],
  },
  {
    countryCode: 'DE',
    countryName: 'Germany',
    flag: 'DE',
    competitions: [
      { competitionName: 'Bundesliga', competitionCode: 'BL1', broadcasterName: 'Sky Sport & DAZN', platformType: 'Streaming & TV', officialWebsite: 'https://www.dazn.com', commentaryLanguages: ['German'] },
      { competitionName: 'UEFA Champions League', competitionCode: 'CL', broadcasterName: 'DAZN & Prime Video', platformType: 'OTT Streaming', officialWebsite: 'https://www.dazn.com', commentaryLanguages: ['German'] },
      { competitionName: 'DFB-Pokal', competitionCode: 'DFB', broadcasterName: 'ARD, ZDF & Sky Sport', platformType: 'Free-to-Air', officialWebsite: 'https://www.sportschau.de', commentaryLanguages: ['German'] },
      { competitionName: 'Premier League', competitionCode: 'PL', broadcasterName: 'Sky Sport Deutschland', platformType: 'Streaming & TV', officialWebsite: 'https://sport.sky.de', commentaryLanguages: ['German'] },
    ],
  },
];

export const BROADCAST_DIRECTORIES = TOP_BROADCASTER_REGIONS;
