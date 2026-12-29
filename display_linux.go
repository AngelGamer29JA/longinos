//go:build !web

package main

import "os"

// GTK 4.14 can receive a Wayland frame callback after a surface is destroyed.
// Prefer X11 when available, respecting explicitly selected backends.
func init() {
	if os.Getenv("GDK_BACKEND") == "" && os.Getenv("DISPLAY") != "" {
		os.Setenv("GDK_BACKEND", "x11,wayland")
	}
}
