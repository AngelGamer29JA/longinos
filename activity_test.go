package main

import (
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestTrace(t *testing.T) {
	const id = "dadd450b-7dae-4833-bf99-381b8570c931"
	input := `{"prompt":"Cima. Río","agents":[{"provider":"Local","key":"PRIVATE"},{"provider":"Local"},{"provider":"Local"}],"count":2,"run":"` + id + `"}`
	req := httptest.NewRequest("POST", "/agents", strings.NewReader(input))
	req.Header.Set("X-Longinos", "1")
	res := httptest.NewRecorder()
	editor().ServeHTTP(res, req)
	if res.Code != 200 || strings.Contains(res.Body.String(), "PRIVATE") {
		t.Fatal("registro no válido")
	}
	var data struct {
		Trace  traceView
		Scenes []scene
	}
	if json.Unmarshal(res.Body.Bytes(), &data) != nil || len(data.Scenes) != 2 {
		t.Fatal(res.Body.String())
	}
	for _, s := range data.Trace.Steps {
		if s.State != "done" || s.Response == "" || s.Finish < s.Start || s.Request == "" {
			t.Fatal(s)
		}
	}
	if _, ok := running.Load(id); ok {
		t.Fatal("registro en memoria tras finalizar")
	}
	j := &jobTrace{since: time.Now()}
	j.start(0, model{Provider: "Codex CLI", Key: "PRIVATE"}, "Guion", "brief")
	running.Store(id, j)
	defer running.Delete(id)
	req = httptest.NewRequest("POST", "/agents/progress/"+id, nil)
	req.Header.Set("X-Longinos", "1")
	res = httptest.NewRecorder()
	editor().ServeHTTP(res, req)
	if !strings.Contains(res.Body.String(), "running") || strings.Contains(res.Body.String(), "PRIVATE") {
		t.Fatal("estado no válido")
	}
}
