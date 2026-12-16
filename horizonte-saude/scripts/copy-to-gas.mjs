// Copia o HTML de arquivo único para a pasta do Apps Script como Index.html.
import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../dist-gas/index.html', import.meta.url));
const to = fileURLToPath(new URL('../../apps-script/Index.html', import.meta.url));
copyFileSync(from, to);
console.log(`Index.html atualizado em ${to}`);
