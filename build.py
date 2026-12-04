import subprocess
subprocess.run(['npx','esbuild','src/main.js','--bundle','--minify','--format=iife','--target=es2019','--outfile=dist/bundle.js','--log-level=warning'],check=True)
b=open('dist/bundle.js').read().replace('</script','<\\/script')
t=open('index.template.html').read()
open('dist/index.html','w').write(t.replace('/*BUNDLE*/',b))
import os; print('size KB', os.path.getsize('dist/index.html')//1024)
