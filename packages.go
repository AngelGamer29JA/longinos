package main

import (
	"context"
	_ "embed"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

//go:embed LICENSE
var projectLicense string

func ffmpegPath() string {
	exe, _ := os.Executable()
	name := "ffmpeg"
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	file := filepath.Join(filepath.Dir(exe), name)
	if info, e := os.Stat(file); e == nil && info.Mode().IsRegular() {
		return file
	}
	return name
}

func packages(w http.ResponseWriter, r *http.Request) {
	ctx, stop := context.WithTimeout(r.Context(), 2500*time.Millisecond)
	defer stop()
	info := map[string]string{"Go": runtime.Version(), "platform": runtime.GOOS + "/" + runtime.GOARCH}
	if b, e := exec.CommandContext(ctx, ffmpegPath(), "-version").Output(); e == nil {
		if fields := strings.Fields(string(b)); len(fields) >= 3 {
			info["FFmpeg"] = fields[2]
		}
	}
	client := &http.Client{Timeout: 900 * time.Millisecond, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	req, _ := http.NewRequestWithContext(ctx, "GET", "http://127.0.0.1:11434/api/version", nil)
	if res, e := client.Do(req); e == nil {
		defer res.Body.Close()
		var o struct{ Version string }
		if res.StatusCode == 200 && json.NewDecoder(io.LimitReader(res.Body, 4096)).Decode(&o) == nil {
			info["Ollama"] = o.Version
		}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(info)
}

func licenses(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	id := r.PathValue("id")
	switch id {
	case "MIT":
		io.WriteString(w, projectLicense)
	case "Go", "Wails", "Lucide":
		b, _ := files.ReadFile("ui/LICENSE-" + strings.ToLower(id))
		w.Write(b)
	case "FFmpeg":
		ctx, stop := context.WithTimeout(r.Context(), 3*time.Second)
		defer stop()
		b, e := exec.CommandContext(ctx, ffmpegPath(), "-hide_banner", "-L").CombinedOutput()
		if e != nil {
			io.WriteString(w, "No se detectó FFmpeg. La licencia depende de la compilación instalada.")
			return
		}
		w.Write(b)
	default:
		http.NotFound(w, r)
	}
}
