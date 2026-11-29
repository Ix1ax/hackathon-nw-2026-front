// Package tcplisten provides the listener API required by fasthttp.
package tcplisten

import (
	"errors"
	"net"
)

// Config matches the Linux listener options referenced by fasthttp.
type Config struct {
	ReusePort, DeferAccept, FastOpen bool
	Backlog                          int
}

func (*Config) NewListener(_, _ string) (net.Listener, error) {
	return nil, errors.New("TCP listeners are unavailable in the browser")
}
