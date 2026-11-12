import{readdir,readFile,writeFile}from'node:fs/promises';import{brotliCompressSync,constants}from'node:zlib';
const root=new URL('../dist/models/spatial/',import.meta.url);let raw=0,compressed=0;
for(const name of await readdir(root)){if(!name.endsWith('.glb'))continue;const bytes=await readFile(new URL(name,root));const br=brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}});await writeFile(new URL(name+'.br',root),br);raw+=bytes.length;compressed+=br.length}
console.log(`Blender models: ${raw} source bytes, ${compressed} Brotli transfer bytes. Geometry is unchanged.`);
