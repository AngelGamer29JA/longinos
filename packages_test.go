package main

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestLicenses(t *testing.T) {
	h := editor()
	for id, want := range map[string]string{"MIT": "Longinos contributors", "Wails": "Lea Anthony", "Lucide": "Lucide", "Go": "Go Authors"} {
		r := httptest.NewRequest("POST", "/license/"+id, nil)
		r.Header.Set("X-Longinos", "1")
		out := httptest.NewRecorder()
		h.ServeHTTP(out, r)
		if out.Code != 200 || !strings.Contains(out.Body.String(), want) {
			t.Errorf("Falta licencia %s", id)
		}
	}
}
