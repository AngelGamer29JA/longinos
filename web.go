//go:build web

package main

import (
	"log"
	"net/http"
)

func main() {
	h := editor()
	log.Println("http://127.0.0.1:7319")
	log.Fatal(http.ListenAndServe("127.0.0.1:7319", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != "127.0.0.1:7319" {
			http.Error(w, "Host inválido", 403)
			return
		}
		h.ServeHTTP(w, r)
	})))
}
