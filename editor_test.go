package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func postPlan(prompt string, providers ...string) *httptest.ResponseRecorder {
	agents := []model{}
	for _, name := range providers {
		key := "test"
		if _, ok := clients[name]; ok {
			key = ""
		}
		agents = append(agents, model{name, "mock", key})
	}
	data, _ := json.Marshal(map[string]any{"count": 2, "prompt": prompt, "agents": agents})
	r := httptest.NewRequest("POST", "/agents", strings.NewReader(string(data)))
	r.Header.Set("X-Longinos", "1")
	w := httptest.NewRecorder()
	editor().ServeHTTP(w, r)
	return w
}

type fakeTransport struct{ handler http.HandlerFunc }

func (f fakeTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	w := httptest.NewRecorder()
	f.handler(w, r)
	return w.Result(), nil
}
func TestParallel(t *testing.T) {
	var started atomic.Int32
	all := make(chan struct{})
	original := http.DefaultTransport
	defer func() { http.DefaultTransport = original }()
	http.DefaultTransport = fakeTransport{func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		if started.Add(1) == 3 {
			close(all)
		}
		select {
		case <-all:
		case <-time.After(2 * time.Second):
			t.Error("Los agentes no trabajaron en paralelo")
			return
		}
		switch {
		case strings.Contains(string(b), "títulos"):
			if r.Header.Get("x-api-key") != "test" {
				t.Error("Falta la clave de Claude")
			}
			io.WriteString(w, `{"content":[{"text":"[\"Sol\",\"Luna\"]"}]}`)
		case strings.Contains(string(b), "duraciones"):
			io.WriteString(w, `{"output":[{"content":[{"text":"[2,5]"}]}]}`)
		default:
			io.WriteString(w, `{"choices":[{"message":{"content":"[\"warm\",\"cool\"]"}}]}`)
		}
	}}
	w := postPlan("dos tomas", "Claude", "Codex", "Ollama")
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"Title":"Luna","Seconds":5,"Look":"cool"`) {
		t.Fatal(w.Code, w.Body.String())
	}
}
func TestLocal(t *testing.T) {
	w := postPlan("Cálido y rápido. Noche", "Local", "Local", "Local")
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"Title":"Noche","Seconds":2,"Look":"warm"`) {
		t.Fatal(w.Body.String())
	}
	if postPlan(" ", "Local", "Local", "Local").Code != 400 {
		t.Fatal("Prompt vacío aceptado")
	}
	if postPlan("Sol", "desconocido", "Local", "Local").Code != 502 {
		t.Fatal("Proveedor desconocido aceptado")
	}
}
