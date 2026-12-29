# Builds one self-contained HTML file with the piano recordings inside it, for opening from disk.
import base64,json
s=open('index.html').read()
a="const r=await fetch(`${k}/${n}.mp3`);if(!r.ok)throw r.status;const b=await r.arrayBuffer(),buf="
assert s.count(a)==1
s=s.replace(a,"const b=Uint8Array.from(atob(SAMPLES[k+'/'+n]),c=>c.charCodeAt(0)).buffer,buf=")
import glob
d={f[:-4]:base64.b64encode(open(f,'rb').read()).decode() for k in('grand','rhodes','strings','guitar','pizz') for f in sorted(glob.glob(k+'/*.mp3'))}
i=s.rindex('</body>');j=s.index('<script>\n// Chord engine')
s=s[:j]+'<script>const SAMPLES='+json.dumps(d)+'</script>\n'+s[j:]
open('Chord bloom.html','w').write(s);print(len(s)/1e6,'MB')
