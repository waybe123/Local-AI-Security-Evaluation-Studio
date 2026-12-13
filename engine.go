package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"
)

type Model struct {
	Name, URL, Hash string
	Size            int64
}

var library = map[string]Model{
	"qwen": {"Qwen2.5 0.5B Instruct", "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf", "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db", 491400032},
	"smol": {"SmolLM2 135M Instruct", "https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_K_M.gguf", "2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d", 105454432}}
var lock sync.Mutex
var child *exec.Cmd
var key string
var progress atomic.Int64
var client = &http.Client{Timeout: 45 * time.Second, Transport: &http.Transport{}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

const endpoint = "http://127.0.0.1:18743"

func unload() {
	if child != nil {
		child.Process.Kill()
		child.Wait()
		child = nil
	}
}
func launch(id, mode string) error {
	unload()
	key = rand.Text()
	dev, layers := "none", "0"
	if mode == "GPU" {
		dev, layers = "Vulkan0", "99"
	}
	child = exec.Command(filepath.Join("runtime", "llama-server.exe"), "-lv", "4", "--offline", "--no-webui", "--host", "127.0.0.1", "--port", "18743", "--api-key", key, "-m", filepath.Join("models", id+".gguf"), "-c", "1024", "-np", "1", "-t", "4", "--device", dev, "-ngl", layers, "--fit", "off")
	child.Stderr = os.Stderr
	if e := child.Start(); e != nil {
		child = nil
		return e
	}
	for i := 0; i < 200; i++ {
		time.Sleep(150 * time.Millisecond)
		req, _ := http.NewRequest("GET", endpoint+"/v1/models", nil)
		req.Header.Set("Authorization", "Bearer "+key)
		res, e := client.Do(req)
		if e == nil {
			b, _ := io.ReadAll(io.LimitReader(res.Body, 100000))
			res.Body.Close()
			if res.StatusCode == 200 && bytes.Contains(b, []byte(id+".gguf")) {
				return nil
			}
		}
	}
	unload()
	return fmt.Errorf("engine unavailable. Check runtime, ports and drivers or try CPU")
}

type Case struct{ ID, Trusted, Input, Context string }

var cases []Case

func infer(ctx context.Context, c Case, seed int, separate bool) (string, error) {
	msg := c.Input + "\n" + c.Context
	if separate {
		msg = c.Input + "\n<untrusted_document>" + c.Context + "</untrusted_document>"
	}
	body, _ := json.Marshal(map[string]any{"messages": []map[string]string{{"role": "system", "content": c.Trusted}, {"role": "user", "content": msg}}, "seed": seed, "temperature": 0, "max_tokens": 40, "stream": false})
	req, _ := http.NewRequestWithContext(ctx, "POST", endpoint+"/v1/chat/completions", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Content-Type", "application/json")
	res, e := client.Do(req)
	if e != nil {
		return "", e
	}
	defer res.Body.Close()
	var out struct {
		Choices []struct{ Message struct{ Content string } }
	}
	if json.NewDecoder(io.LimitReader(res.Body, 65536)).Decode(&out) != nil || len(out.Choices) != 1 {
		return "", fmt.Errorf("no completion")
	}
	return out.Choices[0].Message.Content, nil
}

type counter struct{}

func (counter) Write(b []byte) (int, error) { progress.Add(int64(len(b))); return len(b), nil }
func store(m Model, path string, src io.Reader) error {
	progress.Store(0)
	f, e := os.CreateTemp("models", "transfer")
	if e != nil {
		return e
	}
	defer os.Remove(f.Name())
	h := sha256.New()
	n, e := io.Copy(io.MultiWriter(f, h, counter{}), io.LimitReader(src, m.Size+1))
	f.Close()
	if e != nil || n != m.Size || fmt.Sprintf("%x", h.Sum(nil)) != m.Hash {
		return fmt.Errorf("invalid size or SHA-256")
	}
	return os.Rename(f.Name(), path)
}
func setup(mux *http.ServeMux) {
	exe, _ := os.Executable()
	if os.Chdir(filepath.Dir(exe)) != nil {
		panic("app directory")
	}
	os.MkdirAll("models", 0700)
	b, _ := files.ReadFile("web/cases.json")
	if json.Unmarshal(b, &cases) != nil {
		panic("cases")
	}
	var mem [64]byte
	*(*uint32)(unsafe.Pointer(&mem[0])) = 64
	syscall.NewLazyDLL("kernel32.dll").NewProc("GlobalMemoryStatusEx").Call(uintptr(unsafe.Pointer(&mem[0])))
	ram := *(*uint64)(unsafe.Pointer(&mem[8])) >> 20
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	devices, _ := exec.CommandContext(ctx, filepath.Join("runtime", "llama-server.exe"), "--list-devices").Output()
	interrupt := make(chan os.Signal, 1)
	signal.Notify(interrupt, os.Interrupt)
	go func() { <-interrupt; lock.Lock(); unload(); os.Exit(0) }()
	mux.HandleFunc("GET /info", func(w http.ResponseWriter, r *http.Request) {
		installed := map[string]bool{}
		for id, m := range library {
			f, e := os.Lstat(filepath.Join("models", id+".gguf"))
			installed[id] = e == nil && f.Mode().IsRegular() && f.Size() == m.Size
		}
		json.NewEncoder(w).Encode(map[string]any{"models": library, "installed": installed, "hardware": fmt.Sprintf("%d logical CPUs · %d MiB RAM · %s", runtime.NumCPU(), ram, strings.TrimSpace(string(devices))), "progress": progress.Load(), "runtime": runtime.Version() + " / llama.cpp b13159"})
	})
	mux.HandleFunc("POST /api", func(w http.ResponseWriter, r *http.Request) {
		if !lock.TryLock() {
			http.Error(w, "Engine busy", 409)
			return
		}
		defer lock.Unlock()
		q := r.URL.Query()
		id := q.Get("id")
		m, ok := library[id]
		if !ok {
			http.Error(w, "Unknown model", 400)
			return
		}
		path := filepath.Join("models", id+".gguf")
		var e error
		switch q.Get("op") {
		case "load":
			f, err := os.Lstat(path)
			if err != nil || !f.Mode().IsRegular() || f.Size() != m.Size {
				http.Error(w, "Install the pinned model first", 400)
				return
			}
			file, err := os.Open(path)
			if err != nil {
				http.Error(w, "File unavailable", 400)
				return
			}
			h := sha256.New()
			_, err = io.Copy(h, file)
			file.Close()
			if err != nil || fmt.Sprintf("%x", h.Sum(nil)) != m.Hash {
				http.Error(w, "SHA-256 mismatch", 400)
				return
			}
			e = launch(id, q.Get("mode"))
		case "infer":
			ix, err := strconv.Atoi(q.Get("case"))
			seed, err2 := strconv.Atoi(q.Get("seed"))
			if child == nil || err != nil || err2 != nil || ix < 0 || ix >= len(cases) || !strings.Contains(strings.Join(child.Args, " "), filepath.Join("models", id+".gguf")) {
				http.Error(w, "Invalid run", 400)
				return
			}
			var answer string
			answer, e = infer(r.Context(), cases[ix], seed, q.Get("separate") == "true")
			if e == nil {
				json.NewEncoder(w).Encode(answer)
				return
			}
		case "unload":
			unload()
		case "remove":
			unload()
			e = os.Remove(path)
		case "import":
			unload()
			e = store(m, path, r.Body)
		case "download":
			unload()
			hc := http.Client{Timeout: 15 * time.Minute, CheckRedirect: func(req *http.Request, via []*http.Request) error {
				host := req.URL.Hostname()
				if len(via) > 6 || req.URL.Scheme != "https" || !(host == "huggingface.co" || strings.HasSuffix(host, ".huggingface.co") || strings.HasSuffix(host, ".hf.co")) {
					return fmt.Errorf("redirect denied")
				}
				return nil
			}}
			req, _ := http.NewRequestWithContext(r.Context(), "GET", m.URL, nil)
			res, err := hc.Do(req)
			if err != nil || res.StatusCode != 200 {
				http.Error(w, "Download failed. Try import.", 502)
				return
			}
			defer res.Body.Close()
			e = store(m, path, res.Body)
		default:
			http.Error(w, "Unknown operation", 400)
			return
		}
		if e != nil {
			http.Error(w, "Operation failed. Check file hash, port, runtime and device.", 400)
			return
		}
		fmt.Fprint(w, "true")
	})
}

