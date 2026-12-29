p=open('page.html').read()
p=p.replace('/*THEORY*/',open('theory.js').read().strip()).replace('/*APP*/',open('app.js').read().strip())
assert '</script' not in open('app.js').read()
open('index.html','w').write(p);print(len(p))
