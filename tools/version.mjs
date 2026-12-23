// Copies the version from package.json into the app, so there is only one number to change.
import { readFileSync, writeFileSync } from 'node:fs';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
writeFileSync('src/version.ts', `// Written by tools/version.mjs from package.json. Do not edit.\nexport const VERSION = '${version}';\n`);
