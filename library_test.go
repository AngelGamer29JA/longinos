package main

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestPicker(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)
	dir := filepath.Join(home, "Longinos")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"sample.mp4", ".hidden.mp4", "notes.txt", "sample.longinos"} {
		if err := os.WriteFile(filepath.Join(dir, name), []byte("demo"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	for path, status := range map[string]int{"sample.mp4": 200, "sample.longinos": 404, ".hidden.mp4": 404, "../sample.mp4": 404, "notes.txt": 404} {
		r := httptest.NewRequest("POST", "/local?kind=media&base=Longinos&path="+path, nil)
		r.Header.Set("X-Longinos", "1")
		w := httptest.NewRecorder()
		localFiles(w, r)
		if w.Code != status {
			t.Errorf("%s ⇒ %d", path, w.Code)
		}
	}
}
