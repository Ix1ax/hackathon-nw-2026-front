// Command browser exposes the lab's HTTP contract to a dedicated Web Worker.
package main

import (
	"io"
	"net/http"
	"strings"
	"syscall/js"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/ix1ax/nwstep-hackaton-2026/golang/internal/xeno"
	"github.com/rs/zerolog"
)

func main() {
	app := fiber.New(fiber.Config{BodyLimit: 20 * 1024 * 1024})
	app.Use(recover.New())
	xeno.NewModule(zerolog.Nop()).RegisterV2(app.Group("/api/v2"))

	request := js.FuncOf(func(_ js.Value, args []js.Value) any {
		message := args[0].Get("data")
		go func() {
			result := map[string]any{"id": message.Get("id").Int()}
			status, body, err := dispatch(app, message)
			if err != nil {
				result["error"] = err.Error()
			} else {
				result["status"] = status
				result["body"] = body
			}
			js.Global().Call("postMessage", js.ValueOf(result))
		}()
		return nil
	})
	js.Global().Set("onmessage", request)
	js.Global().Call("postMessage", js.ValueOf(map[string]any{"ready": true}))
	select {}
}

func dispatch(app *fiber.App, message js.Value) (int, string, error) {
	req, err := http.NewRequest(message.Get("method").String(),
		"http://localhost"+message.Get("url").String(),
		strings.NewReader(message.Get("body").String()))
	if err != nil {
		return 0, "", err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := app.Test(req, -1)
	if err != nil {
		return 0, "", err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(res.Body)
	return res.StatusCode, string(body), err
}
