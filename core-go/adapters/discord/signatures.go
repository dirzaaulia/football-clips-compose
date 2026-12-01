package discord

import (
	"crypto/ed25519"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strconv"
	"time"
)

func verifyDiscordSignature(pubKey ed25519.PublicKey, timestamp, sigHex string, body []byte) bool {
	if timestamp == "" || sigHex == "" {
		return false
	}
	tsSec, err := strconv.ParseInt(timestamp, 10, 64)
	if err != nil {
		return false
	}
	age := time.Since(time.Unix(tsSec, 0))
	if age > 5*time.Minute || age < -5*time.Minute {
		return false
	}
	sig, err := hex.DecodeString(sigHex)
	if err != nil || len(sig) != ed25519.SignatureSize {
		return false
	}
	msg := append([]byte(timestamp), body...)
	return ed25519.Verify(pubKey, msg, sig)
}

func appendUnique(items []string, val string) []string {
	if val == "" {
		return items
	}
	for _, item := range items {
		if item == val {
			return items
		}
	}
	return append(items, val)
}

func writeMessageResponse(w http.ResponseWriter, content string) {
	writeJSON(w, interactionResponse{
		Type: 4,
		Data: &interactionMessageData{Content: content},
	})
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}
