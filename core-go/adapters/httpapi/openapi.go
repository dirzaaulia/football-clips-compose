package httpapi

import "net/http"

func (s *Server) handleOpenAPISpec(w http.ResponseWriter, r *http.Request) {
	spec := map[string]any{
		"openapi": "3.1.0",
		"info": map[string]any{
			"title":       "Football Highlights & Clips Commercial Data API",
			"version":     "1.0.0",
			"description": "Global football fixtures, live scores, standings, clubs, verified official highlights, shorts, and tactical xG analytics.",
		},
		"servers": []map[string]any{
			{"url": "https://api.fc.dirzaaulia.com", "description": "Production Edge Gateway"},
		},
		"components": map[string]any{
			"securitySchemes": map[string]any{
				"ApiKeyAuth": map[string]any{
					"type": "apiKey",
					"in":   "header",
					"name": "X-API-Key",
				},
			},
		},
		"security": []map[string]any{{"ApiKeyAuth": []string{}}},
		"paths": map[string]any{
			"/v1/competitions":         openAPIGet("List active competitions", nil),
			"/v1/matches":              openAPIGet("List paginated matches & scores", []string{"competition", "status", "date_from", "date_to", "team_id", "has_highlight", "page", "per_page"}),
			"/v1/matches/{id}":         openAPIGet("Get single match by ID", []string{"id"}),
			"/v1/matches/{id}/tactics": openAPIPublicGet("Get tactical xG, formation & boxscore", []string{"id"}),
			"/v1/standings":            openAPIGet("Get league standings", []string{"competition", "season"}),
			"/v1/clubs":                openAPIGet("List supported clubs", []string{"competition", "q", "page", "per_page"}),
			"/v1/highlights":           openAPIGet("List matches with official highlights", []string{"competition", "embeddable_only", "page", "per_page"}),
			"/v1/shorts":               openAPIGet("List verified football shorts", []string{"competition", "page", "per_page"}),
			"/v1/usage":                openAPIGet("Inspect your API key quota & 7-day usage", nil),
		},
	}
	w.Header().Set("Cache-Control", "public, max-age=300")
	writeJSON(w, http.StatusOK, spec)
}

func openAPIPublicGet(summary string, params []string) map[string]any {
	op := openAPIGet(summary, params)
	if getOp, ok := op["get"].(map[string]any); ok {
		getOp["security"] = []map[string]any{}
	}
	return op
}

func openAPIGet(summary string, params []string) map[string]any {
	pList := make([]map[string]any, 0, len(params))
	for _, p := range params {
		in := "query"
		req := p == "competition" && summary == "Get league standings"
		if p == "id" {
			in = "path"
			req = true
		}
		pList = append(pList, map[string]any{
			"name":     p,
			"in":       in,
			"required": req,
			"schema":   map[string]any{"type": "string"},
		})
	}
	return map[string]any{
		"get": map[string]any{
			"summary":    summary,
			"parameters": pList,
			"responses": map[string]any{
				"200": map[string]any{"description": "Success"},
				"401": map[string]any{"description": "Missing or invalid X-API-Key"},
				"429": map[string]any{"description": "RPM or daily quota exceeded"},
			},
		},
	}
}

func (s *Server) handleAPIDocs(w http.ResponseWriter, r *http.Request) {
	const html = `<!doctype html>
<html>
<head>
  <title>Football Highlights & Clips API Docs</title>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body>
  <script id="api-reference" data-url="/v1/openapi.json" data-configuration='{"theme":"kepler"}'></script>
  <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
</body>
</html>`
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=300")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(html))
}

func (s *Server) registerCommercialRoutes() {
	s.mux.HandleFunc("GET /v1/openapi.json", s.handleOpenAPISpec)
	s.mux.HandleFunc("GET /v1/docs", s.handleAPIDocs)
	s.mux.HandleFunc("GET /v1/competitions", s.requireCommercialAuth(s.handlePublicCompetitions))
	s.mux.HandleFunc("GET /v1/matches", s.requireCommercialAuth(s.handlePublicMatches))
	s.mux.HandleFunc("GET /v1/matches/{id}", s.requireCommercialAuth(s.handlePublicMatchByID))
	s.mux.HandleFunc("GET /v1/standings", s.requireCommercialAuth(s.handlePublicStandings))
	s.mux.HandleFunc("GET /v1/clubs", s.requireCommercialAuth(s.handlePublicClubs))
	s.mux.HandleFunc("GET /v1/highlights", s.requireCommercialAuth(s.handlePublicHighlights))
	s.mux.HandleFunc("GET /v1/shorts", s.requireCommercialAuth(s.handlePublicShorts))
	s.mux.HandleFunc("GET /v1/usage", s.requireCommercialAuth(s.handleBuyerUsage))
	s.mux.HandleFunc("GET /v1/admin/api-keys", s.requireAdmin(s.handleAdminListAPIKeys))
	s.mux.HandleFunc("POST /v1/admin/api-keys", s.requireAdmin(s.handleAdminCreateAPIKey))
	s.mux.HandleFunc("POST /v1/admin/api-keys/{id}/suspend", s.requireAdmin(s.handleAdminSetAPIKeyStatus("SUSPENDED")))
	s.mux.HandleFunc("POST /v1/admin/api-keys/{id}/unsuspend", s.requireAdmin(s.handleAdminSetAPIKeyStatus("ACTIVE")))
	s.mux.HandleFunc("DELETE /v1/admin/api-keys/{id}", s.requireAdmin(s.handleAdminDeleteAPIKey))
	s.mux.HandleFunc("GET /v1/admin/api-abuse", s.requireAdmin(s.handleAdminListAPIAbuse))
}
