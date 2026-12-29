package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

type clientSpec struct{ Bin, Login string }

var clients = map[string]clientSpec{
	"Codex CLI":       {"codex", "codex login"},
	"Antigravity CLI": {"agy", "agy login"},
	"Claude Code":     {"claude", "claude auth login"},
}
var modelName = regexp.MustCompile("^[a-zA-Z0-9][a-zA-Z0-9._:/+@-]{0,127}$")

func findClient(spec clientSpec) string {
	if path, e := exec.LookPath(spec.Bin); e == nil && filepath.IsAbs(path) {
		return path
	}
	home, _ := os.UserHomeDir()
	dirs := []string{".local/bin", ".npm-global/bin", ".bun/bin", ".claude/local", ".antigravity/bin"}
	for _, dir := range dirs {
		if home == "" {
			break
		}
		if path, e := exec.LookPath(filepath.Join(home, dir, spec.Bin)); e == nil {
			return path
		}
	}
	for _, dir := range []string{"/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/usr/lib/chatgpt/resources"} {
		if runtime.GOOS == "windows" {
			break
		}
		if path, e := exec.LookPath(filepath.Join(dir, spec.Bin)); e == nil {
			return path
		}
	}
	return ""
}
func cliInventory(w http.ResponseWriter, r *http.Request) {
	available := map[string]bool{}
	for provider, spec := range clients {
		available[provider] = findClient(spec) != ""
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	json.NewEncoder(w).Encode(available)
}

func validateCLI(m model) error {
	spec, ok := clients[m.Provider]
	if !ok {
		return errors.New("CLI no admitida")
	}
	if m.Key != "" {
		return errors.New("el modo CLI no acepta claves API")
	}
	if m.Model != "" && !modelName.MatchString(m.Model) {
		return errors.New("identificador de modelo no válido")
	}
	if findClient(spec) == "" {
		return fmt.Errorf("no se encontró %s. Instala la CLI e inicia sesión con %s", spec.Bin, spec.Login)
	}
	return nil
}

// Never pass the prompt through a shell or in process arguments.
func cliInput(m model, task string) ([]string, string) {
	var args []string
	switch m.Provider {
	case "Codex CLI":
		args = []string{"exec", "--ephemeral", "--ignore-user-config", "--skip-git-repo-check", "--sandbox", "read-only", "--color", "never", "-c", "features.shell_tool=false", "-c", "features.apps=false", "-c", "features.multi_agent=false", "-c", `web_search="disabled"`}
	case "Claude Code":
		args = []string{"-p", "--output-format", "text", "--no-session-persistence", "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--setting-sources", "", "--max-turns", "1"}
	case "Antigravity CLI":
		args = []string{"--input-format", "stream-json", "--output-format", "stream-json", "--no-server", "--sandbox", "--disable-slash-commands", "--settings", `{"permissions":{"deny":["command(*)","read_file(*)","write_file(*)","mcp(*)","read_url(*)","execute_url(*)","download_url(*)"]}}`}
		msg, _ := json.Marshal(map[string]any{"event": "user", "message": map[string]string{"content": task}})
		task = string(msg)
	}
	if m.Model != "" {
		args = append(args, "--model", m.Model)
	}
	if m.Provider == "Codex CLI" {
		args = append(args, "-")
	}
	return args, task + "\n"
}

// Keep the CLI's own login and keychain environment, excluding API credentials.
func cliEnv() []string {
	var result []string
	for _, entry := range os.Environ() {
		key, _, _ := strings.Cut(entry, "=")
		key = strings.ToUpper(key)
		if strings.HasSuffix(key, "API_KEY") || strings.HasSuffix(key, "_TOKEN") || strings.Contains(key, "PASSWORD") || strings.Contains(key, "SECRET") || strings.HasSuffix(key, "_KEY") || key == "CLAUDECODE" || key == "GOOGLE_APPLICATION_CREDENTIALS" || key == "ANTHROPIC_BASE_URL" || key == "OPENAI_BASE_URL" || key == "PWD" || key == "OLDPWD" {
			continue
		}
		result = append(result, entry)
	}
	return result
}

type boundedOutput struct {
	Buffer bytes.Buffer
	limit  int
}

func (b *boundedOutput) Write(p []byte) (int, error) {
	n := min(len(p), b.limit-b.Len())
	if n > 0 {
		b.Buffer.Write(p[:n])
	}
	return len(p), nil
}

func (b *boundedOutput) Len() int       { return b.Buffer.Len() }
func (b *boundedOutput) String() string { return b.Buffer.String() }

func cliAnswer(provider, raw string) (string, error) {
	if provider == "Antigravity CLI" {
		for _, line := range strings.Split(raw, "\n") {
			var event struct {
				Event  string
				Result struct{ Status, Response string }
			}
			if json.Unmarshal([]byte(line), &event) == nil && event.Event == "result" && event.Result.Status == "SUCCESS" && event.Result.Response != "" {
				return event.Result.Response, nil
			}
		}
		return "", errors.New("agy no devolvió un resultado. Verifica agy login y la versión instalada")
	}
	if strings.TrimSpace(raw) == "" {
		return "", errors.New("la CLI no devolvió texto")
	}
	return strings.TrimSpace(raw), nil
}
func runClient(ctx context.Context, m model, task string) (string, error) {
	if err := validateCLI(m); err != nil {
		return "", err
	}
	spec := clients[m.Provider]
	work, err := os.MkdirTemp("", "longinos-agent-")
	if err != nil {
		return "", errors.New("no se pudo crear el espacio temporal")
	}
	defer os.RemoveAll(work)
	args, input := cliInput(m, task)
	cmd := exec.CommandContext(ctx, findClient(spec), args...)
	cmd.Dir = work
	cmd.Env = cliEnv()
	cmd.Stdin = strings.NewReader(input)
	cmd.WaitDelay = 2 * time.Second
	isolateProcess(cmd)
	stdout := &boundedOutput{limit: 2 << 20}
	stderr := &boundedOutput{limit: 32 << 10}
	cmd.Stdout = stdout
	cmd.Stderr = stderr
	err = cmd.Run()
	if ctx.Err() != nil {
		return "", ctx.Err()
	}
	if err != nil {
		reason := strings.ToLower(stderr.String() + " " + stdout.String())
		for _, word := range []string{"quota", "rate limit", "usage limit", "429"} {
			if strings.Contains(reason, word) {
				return "", errors.New("límite de uso alcanzado en la cuenta de la CLI")
			}
		}
		for _, word := range []string{"unknown option", "unknown flag", "unexpected argument", "flag provided but not defined"} {
			if strings.Contains(reason, word) {
				return "", errors.New("versión de CLI incompatible. Actualízala y vuelve a comprobar")
			}
		}
		return "", fmt.Errorf("no se pudo ejecutar %s. Comprueba el modelo, la conexión y la sesión con %s", spec.Bin, spec.Login)
	}
	if stdout.Len() >= stdout.limit {
		return "", errors.New("respuesta demasiado grande")
	}
	return cliAnswer(m.Provider, stdout.String())
}

func checkClient(w http.ResponseWriter, r *http.Request) {
	var m model
	if json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&m) != nil {
		http.Error(w, "Configuración inválida", 400)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	reply, err := runClient(ctx, m, `Responde exclusivamente con el array JSON ["LISTO"]. No uses herramientas, archivos ni comandos.`)
	if err != nil {
		http.Error(w, err.Error(), 502)
		return
	}
	if !strings.Contains(reply, `"LISTO"`) {
		http.Error(w, "La CLI respondió sin el formato solicitado", 502)
		return
	}
	io.WriteString(w, "Sesión comprobada")
}
