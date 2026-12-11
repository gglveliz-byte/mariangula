"""Fit garment palette and diffuse specular response; preserve mesh and rig.
Usage: python tools/fit_cast_palette.py role source.glb output.glb
"""
import io,json,struct,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
role,src,dst=sys.argv[1:]
assert role in ('rosa','boy','girl')
raw=Path(src).read_bytes()
magic,version,total,n,kind=struct.unpack_from('<4sIIII',raw)
assert (magic,version,total,kind)==(b'glTF',2,len(raw),0x4e4f534a)
d=json.loads(raw[20:20+n]);binary=raw[28+n:]
m=d['materials'][0]
ti=m['pbrMetallicRoughness']['baseColorTexture']['index']
im=d['images'][d['textures'][ti]['source']]
pbr=m['pbrMetallicRoughness']
pbr['metallicFactor']=0.0
if 'normalTexture' in m: m['normalTexture']['scale']=.63
color_view=im['bufferView']
def view(i):
 v=d['bufferViews'][i]; a=v.get('byteOffset',0)
 return binary[a:a+v['byteLength']]
def read_access(i):
 a=d['accessors'][i]; v=d['bufferViews'][a['bufferView']]
 t={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]
 w={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
 stride=v.get('byteStride',np.dtype(t).itemsize*w)
 return np.ndarray((a['count'],w),buffer=binary,dtype=t,
                   offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(stride,np.dtype(t).itemsize))
pic=Image.open(io.BytesIO(view(color_view))).convert('RGB')
W,H=pic.size
bands={'rosa':[(.39,.84),(.11,.56),(.897,1.03)],
       'boy':[(.887,1.04),(.28,.76)],'girl':[(.57,.84),(.15,.595)]}[role]
mask=[Image.new('L',(W,H)) for _ in bands];draw=[ImageDraw.Draw(i) for i in mask]
for mesh in d['meshes']:
 for p in mesh['primitives']:
  if p.get('material',0)!=0 or 'TEXCOORD_0' not in p['attributes']:continue
  v=read_access(p['attributes']['POSITION'])
  lo=float(np.min(v[:,1])); span=max(.0001,float(np.max(v[:,1]))-lo)
  uv=read_access(p['attributes']['TEXCOORD_0'])
  ids=read_access(p['indices']).ravel().reshape((-1,3))
  ys=((v[ids,1]-lo)/span).mean(axis=1)
  for k,(lower,upper) in enumerate(bands):
   for tri in ids[(ys>=lower)&(ys<=upper)]:
    a=uv[tri]*[W-1,H-1]
    if np.ptp(a[:,0])>W*.37 or np.ptp(a[:,1])>H*.37:continue
    draw[k].polygon([tuple(x) for x in a],fill=255)
weights=[np.asarray(x.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8)),dtype=np.float32)/255 for x in mask]
c=np.asarray(pic,dtype=np.float32)/255
r,g,b=c[:,:,0],c[:,:,1],c[:,:,2]
v=c.max(axis=-1); L=r*.2126+g*.7152+b*.0722
sat=v-c.min(axis=-1)
ramp=lambda x,a,b:np.clip((x-a)/(b-a),0,1)
out=c.copy()
def blend(new,alpha):
 global out
 a=np.clip(alpha,0,1)[...,None]
 out=out*(1-a)+new*a
if role=='rosa':
 wine=ramp(r-g,.065,.18)*ramp(b-g,-.06,.045)
 blend(c*[.63,.89,.79],weights[0]*wine*.95)
 grey=L[...,None]*np.array([.81,.78,.78])
 blend(grey,weights[1]*wine*.78)
 blend(c*[.78,.78,.76],weights[2]*ramp(v,.33,.52)*.62)
elif role=='boy':
 blend(c*[.76,.73,.68],weights[0]*ramp(v,.36,.57)*.72)
 blend(L[...,None]*[.98,.96,.91],weights[1]*(1-ramp(sat,.20,.34))*ramp(b-r,-.06,.09)*.48)
else:
 cream=ramp(v,.44,.69)*(1-ramp(sat,.23,.38))
 blend(c*[.70,.60,.52],weights[0]*cream*.94)
 blue=ramp(b-r,.011,.11)
 gray=L[...,None]*[.94,.91,.86]
 blend(gray,weights[1]*blue*.84)
refit=Image.fromarray(np.uint8(np.clip(out,0,1)*255+.5))
encoded=io.BytesIO();refit.save(encoded,format='JPEG',quality=90,optimize=True)
patches={color_view:encoded.getvalue()}
if 'metallicRoughnessTexture' in pbr:
 mi=pbr['metallicRoughnessTexture']['index']
 mr=d['images'][d['textures'][mi]['source']]
 mrview=mr['bufferView']
 mp=np.asarray(Image.open(io.BytesIO(view(mrview))).convert('RGB')).copy()
 mp[:,:,1]=np.uint8(164+.33*mp[:,:,1])
 mp[:,:,2]=0
 mb=io.BytesIO()
 Image.fromarray(mp).save(mb,format='JPEG',quality=91,optimize=True)
 mr['mimeType']='image/jpeg'
 patches[mrview]=mb.getvalue()
buff=bytearray()
for i,v in enumerate(d['bufferViews']):
 data=patches.get(i) if i in patches else view(i)
 buff.extend(bytes((-len(buff))%4))
 v['byteOffset']=len(buff);v['byteLength']=len(data)
 buff.extend(data)
im['mimeType']='image/jpeg';buff.extend(bytes((-len(buff))%4))
d['buffers'][0]['byteLength']=len(buff)
hdr=json.dumps(d,ensure_ascii=False,separators=(',',':')).encode();hdr+=b' '*((-len(hdr))%4)
total=28+len(hdr)+len(buff)
Path(dst).parent.mkdir(parents=True,exist_ok=True)
Path(dst).write_bytes(struct.pack('<4sIIII',b'glTF',2,total,len(hdr),0x4e4f534a)+hdr+struct.pack('<II',len(buff),0x004e4942)+buff)
print(role,'palette and matte cloth; geometry, texture detail and bone clips preserved')
