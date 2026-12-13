package main

import (
	"context"
	"embed"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"time"
)

//go:embed web
var files embed.FS

const addr = "127.0.0.1:18742"

func main() {
	l, e := net.Listen("tcp", addr)
	if e != nil {
		panic(e)
	}
	root, _ := fs.Sub(files, "web")
	mux := http.NewServeMux()
	setup(mux)
	defer unload()
	mux.Handle("/", http.FileServer(http.FS(root)))
	s := &http.Server{ReadHeaderTimeout: 5 * time.Second}
	mux.HandleFunc("POST /quit", func(w http.ResponseWriter, r *http.Request) { go s.Shutdown(context.Background()) })
	s.Handler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr || r.Method != "GET" && r.Header.Get("Origin") != "http://"+addr {
			http.Error(w, "Denied", 403)
			return
		}
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'")
		w.Header().Set("Cache-Control", "no-store")
		mux.ServeHTTP(w, r)
	})
	fmt.Println("http://"+addr, " • Close with Exit or Ctrl+C")
	if len(os.Args) == 1 {
		exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", "http://"+addr).Start()
	}
	s.Serve(l)
}
