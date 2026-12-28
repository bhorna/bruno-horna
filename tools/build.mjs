import { cp } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
await cp(new URL('docs/',root),new URL('dist/',root),{recursive:true,filter:path=>!path.endsWith('.DS_Store')});
console.log('Sitio público listo en dist/.');
