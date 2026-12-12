# packages/jest-config

Shared Jest presets (`node.js` → `createNodeConfig`). Jest runs in native ESM mode, so tests are
launched with `node --experimental-vm-modules`; the workspace `test` scripts already do this. Keep
dependencies that ship ESM or plain CommonJS only. Change presets here, not per workspace.
