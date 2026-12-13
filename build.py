# Assembles index.html from the fragments in src/.
parts=['_head.html','_js_a.js','_frag_utils.js','_js_b.js','_frag_bird.js','_js_c.js']
out=''.join(open('src/'+p).read() for p in parts)+'</script>\n</body>\n</html>\n'
open('index.html','w').write(out)
print('index.html',len(out.encode()),'bytes')
