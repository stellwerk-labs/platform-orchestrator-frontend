// Command console-server delivers the built Console. It is the only program in the image.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"mime"
	"net/http"
	"os"
	"os/signal"
	"path"
	"strings"
	"syscall"
	"time"
)

// settings are the environment variables that the browser reads from window.env.
var settings = []string{
	"BASE_URL",
	"GOOGLE_CLIENT_ID",
	"MICROSOFT_CLIENT_ID",
	"ENVIRONMENT_NAME",
	"VERSION",
	"CONFIG_CAT_SDK_KEY",
	"PRODUCT_NAME",
	"DEPLOYMENT_MODE",
	"RUNNER_ROLLOUTS",
}

func main() {
	if err := run(); err != nil {
		slog.Error("console server stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	files := os.DirFS("/app/build")
	page, err := renderPage(files, os.LookupEnv)
	if err != nil {
		return err
	}
	server := &http.Server{Addr: ":9000", Handler: newHandler(files, page), ReadHeaderTimeout: 10 * time.Second}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()
	failed := make(chan error, 1)
	go func() { failed <- server.ListenAndServe() }()
	slog.Info("console server started", "address", server.Addr, "version", os.Getenv("VERSION"))
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return server.Shutdown(ctx)
}

// renderPage returns index.html with the settings of this installation. A variable that is not set becomes null.
func renderPage(files fs.FS, lookup func(string) (string, bool)) ([]byte, error) {
	html, err := fs.ReadFile(files, "index.html")
	if err != nil {
		return nil, err
	}
	marker := []byte("let ENV_CONFIG")
	if bytes.Count(html, marker) != 1 {
		return nil, errors.New("index.html must contain the settings marker once")
	}
	values := make(map[string]*string, len(settings))
	for _, name := range settings {
		values[name] = nil
		if value, ok := lookup(name); ok {
			values[name] = &value
		}
	}
	data, err := json.Marshal(values) // escapes <, > and &, so no value can end the script element
	if err != nil {
		return nil, fmt.Errorf("encode settings: %w", err)
	}
	return bytes.Replace(html, marker, append([]byte("window.env = "), data...), 1), nil
}

func newHandler(files fs.FS, page []byte) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		asset, image := strings.HasPrefix(name, "assets/"), strings.HasPrefix(name, "images/")
		switch {
		case name == "health":
			w.WriteHeader(http.StatusOK)
		case name != "index.html" && isFile(files, name):
			switch {
			case asset: // the names contain a hash of the content
				w.Header().Set("Cache-Control", "public, max-age=31536000")
			case image:
				w.Header().Set("Cache-Control", "public, max-age=604800")
			default:
				w.Header().Set("Cache-Control", "no-store")
			}
			serveFile(w, r, files, name)
		case asset, image:
			http.NotFound(w, r)
		default: // a route of the application, or its start page
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_, _ = w.Write(page)
		}
	})
}

// serveFile prefers the compressed copy that the image build puts next to a file.
func serveFile(w http.ResponseWriter, r *http.Request, files fs.FS, name string) {
	if isFile(files, name+".gz") {
		w.Header().Set("Vary", "Accept-Encoding")
		if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
			w.Header().Set("Content-Type", mime.TypeByExtension(path.Ext(name)))
			w.Header().Set("Content-Encoding", "gzip")
			name += ".gz"
		}
	}
	http.ServeFileFS(w, r, files, name)
}

func isFile(files fs.FS, name string) bool {
	info, err := fs.Stat(files, name)
	return err == nil && info.Mode().IsRegular()
}
