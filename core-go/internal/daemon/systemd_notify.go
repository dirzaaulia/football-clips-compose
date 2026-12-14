package daemon

import (
	"context"
	"log/slog"
	"net"
	"os"
	"time"
)

func startSystemdNotify(ctx context.Context, logger *slog.Logger) func() {
	sock := os.Getenv("NOTIFY_SOCKET")
	if sock == "" {
		return func() {}
	}
	sendNotify(sock, "READY=1\n", logger)

	done := make(chan struct{})
	go runWatchdogLoop(ctx, done, sock, logger)
	return func() {
		close(done)
		sendNotify(sock, "STOPPING=1\n", logger)
	}
}

func runWatchdogLoop(ctx context.Context, done <-chan struct{}, sock string, logger *slog.Logger) {
	ticker := time.NewTicker(25 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-done:
			return
		case <-ticker.C:
			sendNotify(sock, "WATCHDOG=1\n", logger)
		}
	}
}

func sendNotify(sock, payload string, logger *slog.Logger) {
	addr := &net.UnixAddr{Name: sock, Net: "unixgram"}
	conn, err := net.DialUnix("unixgram", nil, addr)
	if err != nil {
		if logger != nil {
			logger.Debug("[SYSTEMD_NOTIFY_SKIP]", slog.String("err", err.Error()))
		}
		return
	}
	defer func() { _ = conn.Close() }()
	_, _ = conn.Write([]byte(payload))
}
