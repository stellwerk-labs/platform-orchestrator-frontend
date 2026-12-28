package main

import (
	"compress/gzip"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)

const html = "<script>\n  let ENV_CONFIG\n</script>"

func TestRenderPage(t *testing.T) {
	files := fstest.MapFS{"index.html": {Data: []byte(html)}}
	environment := map[string]string{"BASE_URL": `https://api.example.org/?a=1&b="</script>`, "RUNNER_ROLLOUTS": "true", "PRODUCT_NAME": "", "HOME": "/root"}
	page, err := renderPage(files, func(name string) (string, bool) { value, ok := environment[name]; return value, ok })
	if err != nil {
		t.Fatal(err)
	}
	if strings.Count(string(page), "</script>") != 1 {
		t.Fatalf("a value ends the script element: %s", page)
	}
	_, rest, _ := strings.Cut(string(page), "window.env = ")
	var got map[string]*string
	if err := json.NewDecoder(strings.NewReader(rest)).Decode(&got); err != nil {
		t.Fatal(err)
	}
	if len(got) != len(settings) {
		t.Errorf("got %d settings, want %d", len(got), len(settings))
	}
	for name, want := range environment {
		if name == "HOME" {
			if _, ok := got[name]; ok {
				t.Error("a variable that is no setting reaches the browser")
			}
		} else if got[name] == nil || *got[name] != want {
			t.Errorf("%s = %v, want %q", name, got[name], want)
		}
	}
	if value, ok := got["VERSION"]; !ok || value != nil {
		t.Errorf("VERSION is not set and must be null, got %v", value)
	}
}

func TestRenderPageNeedsTheMarker(t *testing.T) {
	if _, err := renderPage(fstest.MapFS{"index.html": {Data: []byte("<html>")}}, func(string) (string, bool) { return "", false }); err == nil {
		t.Fatal("the Console would start without its settings")
	}
}

func TestHandler(t *testing.T) {
	built := time.Date(2026, 12, 23, 0, 0, 0, 0, time.UTC)
	server := httptest.NewServer(newHandler(fstest.MapFS{
		"index.html":           {Data: []byte("unrendered"), ModTime: built},
		"assets/app-1a.js":     {Data: []byte("plain script"), ModTime: built},
		"assets/app-1a.js.gz":  {Data: compress(t, "compressed script"), ModTime: built},
		"assets/app-1a.js.map": {Data: []byte("{}"), ModTime: built},
		"images/nav.svg":       {Data: []byte("<svg/>"), ModTime: built},
		"robots.txt":           {Data: []byte("User-agent: *"), ModTime: built},
	}, []byte("rendered")))
	defer server.Close()
	server.Client().Transport.(*http.Transport).DisableCompression = true
	const year, week, never = "public, max-age=31536000", "public, max-age=604800", "no-store"
	for _, test := range []struct {
		method, path, encoding string
		status                 int
		body, media, cache     string
	}{
		{"GET", "/", "", 200, "rendered", "text/html; charset=utf-8", never},
		{"GET", "/index.html", "", 200, "rendered", "text/html; charset=utf-8", never},
		{"GET", "/orgs/acme/projects/deep", "", 200, "rendered", "text/html; charset=utf-8", never},
		{"GET", "/assets", "", 200, "rendered", "text/html; charset=utf-8", never},
		{"GET", "/assets/app-1a.js", "", 200, "plain script", "text/javascript; charset=utf-8", year},
		{"GET", "/assets/app-1a.js", "gzip, deflate, br", 200, "compressed script", "text/javascript; charset=utf-8", year},
		{"GET", "/assets/app-1a.js", "GZip; q=0.5", 200, "compressed script", "text/javascript; charset=utf-8", year},
		{"GET", "/assets/app-1a.js", "gzip;q=0, *;q=1", 200, "plain script", "text/javascript; charset=utf-8", year},
		{"GET", "/assets/app-1a.js", "gzip;q=0.5, identity;q=1", 200, "plain script", "text/javascript; charset=utf-8", year},
		{"GET", "/assets/app-1a.js", "br, *", 200, "compressed script", "text/javascript; charset=utf-8", year},
		{"GET", "/assets/app-1a.js", "x-gzip", 200, "plain script", "text/javascript; charset=utf-8", year},
		{"GET", "/images/nav.svg", "gzip", 200, "<svg/>", "image/svg+xml", week},
		{"GET", "/robots.txt", "", 200, "User-agent: *", "text/plain; charset=utf-8", never},
		{"GET", "/assets/", "", 404, "", "", ""},
		{"GET", "/assets/old-2b.js", "gzip", 404, "", "", ""},
		{"GET", "/images/none.png", "", 404, "", "", ""},
		{"GET", "/..%2f..%2fetc/passwd", "", 200, "rendered", "text/html; charset=utf-8", never},
		{"GET", "/orgs/a%20b//c", "", 200, "rendered", "text/html; charset=utf-8", never},
		{"HEAD", "/assets/app-1a.js", "gzip", 200, "", "text/javascript; charset=utf-8", year},
		{"GET", "/health", "", 200, "", "", ""},
		{"POST", "/", "", 405, "", "", ""},
	} {
		t.Run(test.method+" "+test.path+" "+test.encoding, func(t *testing.T) {
			response := request(t, server, test.method, test.path, test.encoding, "")
			body := read(t, response)
			if response.StatusCode != test.status {
				t.Fatalf("status %d, want %d", response.StatusCode, test.status)
			}
			if test.status != 200 || test.media == "" {
				if cache := response.Header.Get("Cache-Control"); cache != "" {
					t.Errorf("must not be cached, got %q", cache)
				}
				return
			}
			if body != test.body || response.Header.Get("Content-Type") != test.media || response.Header.Get("Cache-Control") != test.cache {
				t.Errorf("got %q, %v", body, response.Header)
			}
		})
	}
	t.Run("a cached file is not sent again", func(t *testing.T) {
		response := request(t, server, "GET", "/assets/app-1a.js", "gzip", built.Format(http.TimeFormat))
		if response.StatusCode != http.StatusNotModified || response.Header.Get("Vary") != "Accept-Encoding" {
			t.Errorf("got %d %v", response.StatusCode, response.Header)
		}
	})
}

func request(t *testing.T, server *httptest.Server, method, path, encoding, since string) *http.Response {
	t.Helper()
	request, err := http.NewRequest(method, server.URL+path, nil)
	if err != nil {
		t.Fatal(err)
	}
	request.Header.Set("Accept-Encoding", encoding)
	if since != "" {
		request.Header.Set("If-Modified-Since", since)
	}
	response, err := server.Client().Do(request)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = response.Body.Close() })
	return response
}

func read(t *testing.T, response *http.Response) string {
	t.Helper()
	reader := io.Reader(response.Body)
	if response.Header.Get("Content-Encoding") == "gzip" && response.Request.Method != http.MethodHead {
		decompressed, err := gzip.NewReader(response.Body)
		if err != nil {
			t.Fatal(err)
		}
		reader = decompressed
	}
	body, err := io.ReadAll(reader)
	if err != nil {
		t.Fatal(err)
	}
	return string(body)
}

func compress(t *testing.T, text string) []byte {
	t.Helper()
	var data strings.Builder
	writer := gzip.NewWriter(&data)
	if _, err := writer.Write([]byte(text)); err != nil {
		t.Fatal(err)
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	return []byte(data.String())
}
