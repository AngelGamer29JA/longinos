package main

import (
	"encoding/json"
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

type entry struct {
	Name   string
	Folder bool
	Size   int64
}

func allowedFile(name, kind string) bool {
	ext := strings.ToLower(filepath.Ext(name))
	switch kind {
	case "project":
		return ext == ".longinos"
	case "key":
		return name == "catalog.key"
	case "media":
		switch ext {
		case ".png", ".jpg", ".jpeg", ".webp", ".mp4", ".mov", ".webm", ".m4v", ".avif", ".gif":
			return true
		}
	}
	return false
}

// Only registered by the desktop build. Files are resolved inside the chosen root.
func localFiles(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if r.Header.Get("X-Longinos") != "1" {
		http.Error(w, "Petición inválida", 403)
		return
	}
	home, e := os.UserHomeDir()
	if e != nil {
		http.NotFound(w, r)
		return
	}
	q := r.URL.Query()
	kind, base, rel := q.Get("kind"), q.Get("base"), q.Get("path")
	roots := map[string]string{}
	if kind == "key" {
		exe, err := os.Executable()
		if err != nil {
			http.NotFound(w, r)
			return
		}
		roots["Longinos"] = filepath.Dir(exe)
	} else {
		for _, name := range []string{"Longinos", "Vídeos", "Videos", "Imágenes", "Pictures", "Descargas", "Downloads", "Documentos", "Documents", "Escritorio", "Desktop"} {
			path := filepath.Join(home, name)
			if info, err := os.Lstat(path); err == nil && info.IsDir() {
				roots[name] = path
			}
		}
	}
	if base == "" {
		names := []string{}
		for name := range roots {
			names = append(names, name)
		}
		json.NewEncoder(w).Encode(names)
		return
	}
	path, ok := roots[base]
	if !ok || !filepath.IsLocal(rel) {
		http.NotFound(w, r)
		return
	}
	root, err := os.OpenRoot(path)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer root.Close()
	for _, part := range strings.Split(filepath.ToSlash(rel), "/") {
		if strings.HasPrefix(part, ".") && part != "." {
			http.NotFound(w, r)
			return
		}
	}
	f, err := root.Open(rel)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		http.NotFound(w, r)
		return
	}
	if st.IsDir() {
		list := []entry{}
		items, err := f.ReadDir(-1)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		for _, d := range items {
			if strings.HasPrefix(d.Name(), ".") || d.Type()&os.ModeSymlink != 0 {
				continue
			}
			if d.IsDir() && kind != "key" {
				list = append(list, entry{d.Name(), true, 0})
			} else if allowedFile(d.Name(), kind) {
				if info, e := d.Info(); e == nil && info.Mode().IsRegular() {
					list = append(list, entry{d.Name(), false, info.Size()})
				}
			}
		}
		json.NewEncoder(w).Encode(list)
		return
	}
	if !st.Mode().IsRegular() || !allowedFile(st.Name(), kind) || kind == "key" && rel != "catalog.key" {
		http.NotFound(w, r)
		return
	}
	t := mime.TypeByExtension(strings.ToLower(filepath.Ext(st.Name())))
	if t == "" {
		t = "application/octet-stream"
	}
	w.Header().Set("Content-Type", t)
	io.Copy(w, f)
}
