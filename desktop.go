//go:build !web

package main

import (
	"github.com/wailsapp/wails/v3/pkg/application"
	"log"
	"net/http"
	"os"
	"path/filepath"
)

func main() {
	mux := http.NewServeMux()
	mux.Handle("/", editor())
	mux.Handle("/wails/runtime.js", application.BundledAssetFileServer(files))
	start := "/"
	if len(os.Args) == 2 && filepath.Ext(os.Args[1]) == ".longinos" {
		file := os.Args[1]
		if info, e := os.Stat(file); e == nil && info.Mode().IsRegular() {
			start = "/?open=project"
			mux.HandleFunc("POST /startup-project", func(w http.ResponseWriter, r *http.Request) {
				if r.Header.Get("X-Longinos") != "1" {
					http.Error(w, "Petición inválida", 403)
					return
				}
				w.Header().Set("Cache-Control", "no-store")
				http.ServeFile(w, r, file)
			})
		}
	}
	app := application.New(application.Options{Name: "Longinos", Assets: application.AssetOptions{Handler: mux}})
	window := app.Window.NewWithOptions(application.WebviewWindowOptions{Title: "Longinos", Width: 1440, Height: 940, MinWidth: 960, MinHeight: 620, Frameless: true, URL: start})
	mux.HandleFunc("POST /window/{action}", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Longinos") != "1" {
			http.Error(w, "Petición inválida", 403)
			return
		}
		switch r.PathValue("action") {
		case "minimize":
			window.Minimise()
		case "maximize":
			window.ToggleMaximise()
		case "close":
			window.Close()
		default:
			http.NotFound(w, r)
		}
	})
	mux.HandleFunc("POST /local", localFiles)
	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
