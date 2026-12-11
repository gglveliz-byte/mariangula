"""Resize embedded character textures without changing animations or mesh data."""
import io,json,struct,sys
from pathlib import Path
from PIL import Image
source,dest=map(Path,sys.argv[1:3])
b=source.read_bytes()
magic,version,total,js,tag=struct.unpack_from('<4sIIII',b)
assert magic==b'glTF' and version==2 and tag==0x4e4f534a
doc=json.loads(b[20:20+js]); off=28+js
images={im['bufferView']:im for im in doc.get('images',[]) if 'bufferView' in im}
textures=doc.get('textures',[])
normals=set()
for mat in doc.get('materials',[]):
 if 'normalTexture' in mat: normals.add(textures[mat['normalTexture']['index']]['source'])
normal_views={doc['images'][i].get('bufferView') for i in normals}
out=bytearray()
for i,v in enumerate(doc['bufferViews']):
 start=v.get('byteOffset',0); n=v['byteLength']
 raw=b[off+start:off+start+n]
 if i in images:
  pic=Image.open(io.BytesIO(raw)); buf=io.BytesIO()
  pic.thumbnail((768,768),Image.Resampling.LANCZOS)
  if i in normal_views:
   pic.save(buf,format='PNG',optimize=True); images[i]['mimeType']='image/png'
  else:
   pic.convert('RGB').save(buf,format='JPEG',quality=87,optimize=True)
   images[i]['mimeType']='image/jpeg'
  raw=buf.getvalue()
 pad=(-len(out))%4
 if pad:out.extend(b'\0'*pad)
 v['byteOffset']=len(out);v['byteLength']=len(raw);out.extend(raw)
out.extend(b'\0'*((-len(out))%4));doc['buffers'][0]['byteLength']=len(out)
j=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode()
j+=b' '*((-len(j))%4)
length=28+len(j)+len(out)
dest.parent.mkdir(parents=True,exist_ok=True)
dest.write_bytes(struct.pack('<4sIIII',b'glTF',2,length,len(j),0x4e4f534a)+j+struct.pack('<II',len(out),0x004e4942)+out)
print(f'{source.name}: {len(b):,} → {length:,} bytes')
