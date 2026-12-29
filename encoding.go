package main

import (
	"errors"
	"strings"
	"unicode"
)

// Only enumerated settings may enter the FFmpeg command line.
func encodeOptions(format, fps, quality, audio string) ([]string, error) {
	if fps == "" {
		fps = "30"
	}
	switch fps {
	case "12":
		if format != "gif" {
			return nil, errors.New("12 fps solo se admite para GIF")
		}
	case "24", "25", "30", "50", "60":
	default:
		return nil, errors.New("Frecuencia no admitida")
	}
	var h264, vp9, rate string
	switch quality {
	case "small":
		h264, vp9, rate = "29", "39", "96k"
	case "", "balanced":
		h264, vp9, rate = "22", "31", "160k"
	case "high":
		h264, vp9, rate = "17", "23", "256k"
	default:
		return nil, errors.New("Calidad no admitida")
	}
	options := []string{"-threads", "4"}
	switch format {
	case "gif":
		return append(options, "-an", "-vf", "fps=12,scale='min(720,iw)':-2:flags=lanczos", "-loop", "0"), nil
	case "wav":
		return append(options, "-vn", "-c:a", "pcm_s16le", "-ar", "48000"), nil
	case "mp4", "mov":
		options = append(options, "-c:v", "libx264", "-crf", h264, "-preset", "veryfast", "-movflags", "+faststart")
	case "webm":
		options = append(options, "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "5", "-crf", vp9, "-b:v", "0")
	default:
		return nil, errors.New("Formato inválido")
	}
	options = append(options, "-pix_fmt", "yuv420p", "-r", fps)
	if audio == "off" {
		return append(options, "-an"), nil
	}
	codec := "aac"
	if format == "webm" {
		codec = "libopus"
	}
	return append(options, "-c:a", codec, "-b:a", rate), nil
}
func safeName(value string) string {
	var name strings.Builder
	for _, c := range value {
		if unicode.IsLetter(c) || unicode.IsDigit(c) || strings.ContainsRune("-_ ", c) {
			name.WriteRune(c)
		}
		if name.Len() >= 90 {
			break
		}
	}
	if strings.TrimSpace(name.String()) == "" {
		return "Longinos"
	}
	return strings.TrimSpace(name.String())
}
