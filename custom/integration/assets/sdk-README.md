# New API Task Plugin API v1 SDK

This archive contains the Task Plugin API v1 contract files for editors and build tooling.

## Files

- `newapi-plugin-v1.d.ts`: TypeScript declarations for plugin hooks, contexts, manifest metadata, and host utilities.
- `v1.schema.json`: JSON Schema for the plugin manifest.

Use the declarations as a reference or copy them into a partner plugin repository for type checking. The plugin runtime executes a single JavaScript ES module; the declarations do not add runtime dependencies.

## Documentation

- Task Plugin API v1 reference: `pluginkit/v1.md`
- Plugin authoring guide: `pluginkit/README.md`
- Starter template: `GET /api/custom/integration/plugin-template` in the admin console.

## Validation

```sh
new-api plugin lint plugin.js
new-api plugin test plugin.js --fixture fixture.json
```
