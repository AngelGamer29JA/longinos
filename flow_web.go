//go:build web

package main

import "net/http"

func openFlow(w http.ResponseWriter, r *http.Request) {
	http.Redirect(w, r, "https://labs.google/fx/tools/flow", http.StatusSeeOther)
}
