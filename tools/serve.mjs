#!/usr/bin/env node
// Serves the catalog at http://127.0.0.1:<port> (default 4173). Ctrl+C stops it.
import { startServer } from './lib.mjs';

const port = Number(process.argv[2] ?? 4173);
const server = await startServer({ port });
console.log(`Motion catalog: ${server.origin}`);
console.log('Ctrl+C to stop.');
