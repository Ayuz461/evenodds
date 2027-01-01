# Decisions

Decisions about the shared server are in the `infra` repository.

## Run TypeScript directly in Node 24
- **Chose:** `node src/main.ts`. Node removes the types and runs the rest. `tsc` only checks types.
- **Rejected:** compiling to JavaScript first. That adds a build step and a second copy of every file.
- **Limit:** TypeScript features that need real compiling, such as `enum`, are not allowed. `tsconfig.json` rejects them.

## Biome for linting
- **Chose:** Biome, one tool that checks style and common mistakes.
- **Rejected:** ESLint. Its TypeScript plugin does not support TypeScript 7 yet (checked 1 January 2027).
