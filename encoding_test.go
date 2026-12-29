package main

import (
	"strings"
	"testing"
)

func TestOutput(t *testing.T) {
	for _, tc := range []struct{ format, fps, quality, want string }{
		{"gif", "12", "balanced", "fps=12"}, {"mp4", "60", "small", "-crf 29"}, {"mov", "24", "high", "-crf 17"}, {"webm", "25", "balanced", "libvpx-vp9"}, {"wav", "30", "balanced", "48000"},
	} {
		args, err := encodeOptions(tc.format, tc.fps, tc.quality, "off")
		if err != nil || !strings.Contains(strings.Join(args, " "), tc.want) {
			t.Errorf("%s: %v, %v", tc.format, args, err)
		}
	}
	if _, err := encodeOptions("mp4", "12", "high", "on"); err == nil {
		t.Fatal("Se aceptó una frecuencia incorrecta")
	}
	if safeName("../Mi toma:*1") != "Mi toma1" {
		t.Fatal("Nombre de salida sin validar")
	}
}
