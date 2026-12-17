package domain

// teamAliasData maps a normalized team name to the names used in video titles. It is loaded from
// public.team_aliases through SetTeamAliases.
var teamAliasData = map[string][]string{}
