//go:build unix

package main

import (
	"context"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func fakeCLI(t *testing.T, dir, name, script string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(dir, name), []byte("#!/bin/sh\nset -eu\n"+script), 0700); err != nil {
		t.Fatal(err)
	}
}
func TestMixedClients(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("PATH", dir+":"+os.Getenv("PATH"))
	t.Setenv("OPENAI_API_KEY", "do-not-forward")
	t.Setenv("ANTHROPIC_API_KEY", "do-not-forward")
	t.Setenv("GEMINI_API_KEY", "do-not-forward")
	const check = `
test -z "${OPENAI_API_KEY-}${ANTHROPIC_API_KEY-}${GEMINI_API_KEY-}"
test ! -f editor.go
case "$*" in *UNIQUE_BRIEF*) exit 2;; esac
input=$(cat)
case "$input" in *UNIQUE_BRIEF*) :;; *) exit 3;; esac
`
	fakeCLI(t, dir, "codex", check+`
test "$1" = exec
echo '["Amanecer","Noche"]'`)
	fakeCLI(t, dir, "agy", check+`
case "$input" in *'"event":"user"'*) :;; *) exit 4;; esac
echo '{"event":"init"}'
echo '{"event":"result","result":{"status":"SUCCESS","response":"[3,7]"}}'`)
	fakeCLI(t, dir, "claude", check+`
test "$1" = -p
echo '["natural","mono"]'`)
	w := postPlan("UNIQUE_BRIEF", "Codex CLI", "Antigravity CLI", "Claude Code")
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"Title":"Noche","Seconds":7,"Look":"mono"`) {
		t.Fatal(w.Code, w.Body.String())
	}
}
func TestCLIGuards(t *testing.T) {
	if validateCLI(model{Provider: "Codex CLI", Key: "should-not-pass"}) == nil {
		t.Fatal("No se debe aceptar una clave en modo CLI")
	}
	if validateCLI(model{Provider: "Claude Code", Model: "--tools"}) == nil {
		t.Fatal("Identificador de modelo inválido aceptado")
	}
	b := &boundedOutput{limit: 3}
	io.Copy(b, strings.NewReader("abcdef"))
	if b.String() != "abc" {
		t.Fatal("Límite de salida incorrecto")
	}
	dir := t.TempDir()
	t.Setenv("PATH", dir+":"+os.Getenv("PATH"))
	fakeCLI(t, dir, "codex", `echo "secret-from-cli" >&2;exit 1`)
	_, err := runClient(context.Background(), model{Provider: "Codex CLI"}, "test")
	if err == nil || strings.Contains(err.Error(), "secret-from-cli") {
		t.Fatal("Error no filtrado")
	}
	fakeCLI(t, dir, "codex", `sleep 20`)
	ctx, end := context.WithTimeout(context.Background(), 100*time.Millisecond)
	defer end()
	_, err = runClient(ctx, model{Provider: "Codex CLI"}, "test")
	if err != context.DeadlineExceeded {
		t.Fatalf("Cancelación incorrecta: %v", err)
	}
}
