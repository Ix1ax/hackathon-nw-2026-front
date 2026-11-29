// Command worlds exports the engine's catalog for the static frontend.
package main

import (
	"encoding/json"
	"os"

	"github.com/ix1ax/nwstep-hackaton-2026/golang/internal/xeno/model"
)

func main() {
	if err := json.NewEncoder(os.Stdout).Encode(model.GetPresetWorlds()); err != nil {
		panic(err)
	}
}
