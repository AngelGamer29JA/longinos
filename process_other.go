//go:build !unix

package main

import "os/exec"

func isolateProcess(cmd *exec.Cmd) {}
