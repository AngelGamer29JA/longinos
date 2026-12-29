//go:build !web

package main

import (
	"github.com/wailsapp/wails/v3/pkg/application"
	"net/http"
)

func openFlow(w http.ResponseWriter, r *http.Request) {
	if err := application.Get().Browser.OpenURL("https://labs.google/fx/tools/flow"); err != nil {
		http.Error(w, "No se pudo abrir Google Flow", 500)
	}
}
