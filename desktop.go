//go:build !web

package main

import (
	"github.com/wailsapp/wails/v3/pkg/application"
	"log"
)

func main() {
	app := application.New(application.Options{Name: "Longinos", Assets: application.AssetOptions{Handler: editor()}})
	app.Window.NewWithOptions(application.WebviewWindowOptions{Title: "Longinos", Width: 1440, Height: 940, URL: "/"})
	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
