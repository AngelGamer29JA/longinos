package main

import (
	"encoding/json"
	"net/http"
	"regexp"
	"sync"
	"time"
)

type agentStep struct {
	Role     string `json:"role"`
	Provider string `json:"provider"`
	Model    string `json:"model"`
	Request  string `json:"request"`
	Response string `json:"response"`
	State    string `json:"state"`
	Start    int64  `json:"start"`
	Finish   int64  `json:"finish"`
}
type jobTrace struct {
	lock  sync.Mutex
	since time.Time
	steps [3]agentStep
}
type traceView struct {
	Started time.Time    `json:"started"`
	Elapsed int64        `json:"elapsed"`
	Steps   [3]agentStep `json:"steps"`
}

// Only active requests are retained. Clients receive the final snapshot with the montage.
var running sync.Map
var validRun = regexp.MustCompile("^[a-f0-9-]{36}$")

func (j *jobTrace) start(i int, p model, role, request string) {
	j.lock.Lock()
	defer j.lock.Unlock()
	j.steps[i] = agentStep{Role: role, Provider: p.Provider, Model: p.Model, Request: request, State: "running", Start: time.Since(j.since).Milliseconds()}
}
func (j *jobTrace) finish(i int, response string, err error) {
	j.lock.Lock()
	defer j.lock.Unlock()
	step := &j.steps[i]
	step.State = "done"
	if err != nil {
		step.State = "failed"
	}
	step.Response = response
	step.Finish = time.Since(j.since).Milliseconds()
}
func (j *jobTrace) view() traceView {
	j.lock.Lock()
	defer j.lock.Unlock()
	return traceView{j.since.UTC(), time.Since(j.since).Milliseconds(), j.steps}
}
func progress(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	job, ok := running.Load(r.PathValue("run"))
	if !ok {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	json.NewEncoder(w).Encode(job.(*jobTrace).view())
}
