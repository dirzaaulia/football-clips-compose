package daemon

import (
	"log/slog"
	"net"
	"net/http"
	"strings"
)

// parseBindAddrs splits a comma-separated BIND_ADDR string into trimmed addresses.
func parseBindAddrs(raw string) []string {
	var addrs []string
	for _, part := range strings.Split(raw, ",") {
		if a := strings.TrimSpace(part); a != "" {
			addrs = append(addrs, a)
		}
	}
	return addrs
}

// serveMultiAddr binds one net.Listener per address in rawBindAddr and serves srv on all of them.
// Allows binding loopback + Docker bridge (e.g. 127.0.0.1:8094,172.17.0.1:8094) without colliding
// with tailscaled on the Tailscale interface IP.
func serveMultiAddr(srv *http.Server, rawBindAddr string, logger *slog.Logger, onFatal func()) {
	addrs := parseBindAddrs(rawBindAddr)
	if len(addrs) == 0 {
		if onFatal != nil {
			onFatal()
		}
		return
	}
	listeners := make([]net.Listener, 0, len(addrs))
	for _, addr := range addrs {
		ln, err := net.Listen("tcp", addr)
		if err != nil {
			for _, open := range listeners {
				_ = open.Close()
			}
			logger.Error("HTTP gateway bind failed", slog.String("addr", addr), slog.String("err", err.Error()))
			if onFatal != nil {
				onFatal()
			}
			return
		}
		listeners = append(listeners, ln)
		logger.Info("[HTTP_GATEWAY_LISTEN]", slog.String("addr", ln.Addr().String()))
	}
	for _, ln := range listeners {
		go func(l net.Listener) {
			if err := srv.Serve(l); err != nil && err != http.ErrServerClosed {
				logger.Error("HTTP gateway server stopped unexpectedly", slog.String("addr", l.Addr().String()), slog.String("err", err.Error()))
				if onFatal != nil {
					onFatal()
				}
			}
		}(ln)
	}
}
