# New API task plugin starter

This archive contains a minimal per-task Task Plugin API v1 starter that can be validated and uploaded to New API.

## Files

- `plugin.js`: starter task plugin. Replace `meta.key`, `meta.name`, `models`, endpoints, and request/response mappings with your vendor's API.
- `fixture.json`: deterministic fixture cases for the starter hooks.
- `sdk/newapi-plugin-v1.d.ts`: TypeScript declarations for Task Plugin API v1.
- `sdk/v1.schema.json`: JSON Schema for the plugin manifest.

## Local checks

```sh
new-api plugin lint plugin.js
new-api plugin test plugin.js --fixture fixture.json
```

## Upload and bind

1. Open Console -> Task plugins (`/console/plugins`).
2. Upload `plugin.js` (or `POST /api/plugin/task` with `{"source":"...","remark":"..."}`).
3. Create a channel of type `Task Plugin`, bind the plugin key, and set the channel Base URL and API key.
4. Configure model pricing using the plugin's usage schema. The host owns billing and settlement.

## Rules

- Hooks are synchronous ECMAScript functions. There are no imports, filesystem access, environment variables, `eval`, or global `fetch`.
- Use `utils.fetch` only where the contract allows it and only to declared hosts.
- Usage hooks return usage facts, not prices. Billing fields belong to the host.
- Review plugin source and version diffs before activation; installing a plugin is an administrator trust decision.
