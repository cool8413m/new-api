package pluginkit

import _ "embed"

//go:embed v1.d.ts
var v1TypeDeclarations string

//go:embed v1.schema.json
var v1JSONSchema []byte

// TypeDeclarations returns the TypeScript declarations for Task Plugin API v1.
func TypeDeclarations() string {
	return v1TypeDeclarations
}

// JSONSchema returns the JSON Schema manifest for Task Plugin API v1.
func JSONSchema() []byte {
	return append([]byte(nil), v1JSONSchema...)
}
