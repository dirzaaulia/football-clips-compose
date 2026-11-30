package youtube

import "time"

func (r *TaxonomyRegistry) loadDefaultFallback() {
	r.positiveTerms = []string{
		"highlights", "highlight", "resumen", "resume", "résumé", "resumo",
		"sintesi", "samenvatting", "hoogtepunten", "zusammenfassung", "spielbericht",
		"temps forts", "goals", "goles", "buts", "tore", "cuplikan", "özet", "ozet", "στιγμιότυπα",
	}
	r.negativeRules = []negativeCategoryRule{
		{
			Category:       "GAMING_SIM",
			RejectionLabel: "Gaming/Simulation",
			Terms: []string{
				"efootball", "simulation", "simulated", "gameplay", "game play",
				"ea sports fc", "fc 24", "fc 25", "fc 26", "fc 27", "fifa", "pes",
			},
		},
		{
			Category:       "PRESS_CONFERENCE",
			RejectionLabel: "Press Conference",
			Terms: []string{
				"press conference", "presser", "conferenza", "rueda de prensa",
				"conférence", "pressekonferenz",
			},
		},
		{
			Category:       "INTERVIEW",
			RejectionLabel: "Interview/Vlog",
			Terms: []string{
				"interview", "intervista", "entrevista", "commenta",
				"dichiarazioni", "aftermovie", "vlog", "all access",
			},
		},
		{
			Category:       "STUDIO_DEBATE",
			RejectionLabel: "Studio Debate/Pundit Analysis",
			Terms: []string{
				"analyse", "analysis", "analisis", "discuss", "dissect", "pundit",
				"pundits", "reaction", "reactions", "fan react", "watchalong",
				"comms cam", "tactical analysis", "espn fc", "talksport",
			},
		},
		{
			Category:       "PRE_MATCH_TRAINING",
			RejectionLabel: "Pre-Match / Training",
			Terms: []string{
				"final touches", "before hosting", "before facing", "ahead of", "training",
				"entrenamiento", "rondo", "convocatoria", "squad list", "warm up", "warmup", "preview", "build-up",
			},
		},
	}
	r.lastUpdated = time.Now().UTC()
}
