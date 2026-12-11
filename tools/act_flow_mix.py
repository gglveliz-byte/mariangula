#!/usr/bin/env python3
"""Mix the exported Flow originals with the project's recorded dialogues."""
import argparse, json, math, random, struct, subprocess, wave
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
VOICE=ROOT/'web/assets/audio/voices'
OUT=ROOT/'web/assets/cinematics/final'
REC={
 'plaza': [('nina_juegas_01',1.68),('mariangula_jueguito_01',5.12)],
 'panico': [('rosa_dos_reales_01',.07),('mariangula_gracias_01',5.00),
            ('mariangula_gaste_01',7.14)],
 'acto2': [], 'act3': [], 'fin': []}
FX={
 'plaza':[(.18,'top',.10,-.22),(4.88,'step',.06,.22),(9.35,'top',.075,.10)],
 'panico':[(4.7,'coin',.12,.28),(5.38,'paper',.10,-.16),(7.68,'bell',.15,.20),(8.65,'pulse',.105,0)],
 'acto2':[(.07,'iron',.075,-.12),(3.17,'step',.08,.39),(4.02,'step',.075,.25),(8.55,'pulse',.07,0)],
 'act3':[(.3,'step',.085,-.30),(5.2,'wood',.065,.42),(6.42,'wood',.085,.25),(7.32,'pulse',.075,0)],
 'fin':[(.115,'wood',.14,-.13),(2.84,'step',.085,.44),(3.51,'step',.070,.23),
        (4.44,'step',.055,-.24),(5.5,'pulse',.105,0)]}
R=48000; D=10.04
lengths={'top':.35,'step':.29,'coin':.22,'paper':.45,'bell':2.15,'pulse':.32,'wood':.27,'iron':.48}
def sound(kind,t,noise):
 s=lambda f:math.sin(2*math.pi*t*f)
 if kind=='bell':
  return .49*s(249)*math.exp(-2.4*t)+.34*s(476)*math.exp(-3.8*t)+.13*s(672)*math.exp(-5.8*t)
 if kind=='coin':
  return (.63*s(1250)+.25*s(2150)+.10*s(3174))*math.exp(-27*t)
 if kind=='top':
  return (.59*s(205)+.18*s(438)+.3*noise)*math.exp(-13*t)
 if kind=='iron':
  return (.44*s(131)+.21*s(567)+.25*s(901)+.08*noise)*math.exp(-9*t)
 if kind=='pulse':
  b=max(t-.113,0)
  return math.sin(2*math.pi*t*43)*math.exp(-19*t)+(.58*math.sin(2*math.pi*b*47)*math.exp(-20*b) if t>.113 else 0)
 if kind=='paper':
  return .7*noise*math.sin(math.pi*t/.45)**2*(.52+abs(s(11))*.43)
 if kind=='wood':
  return (.31*s(77)+.21*s(113)+.49*noise)*math.exp(-24*t)
 return (.38*s(57)+.11*s(99)+.49*noise)*math.exp(-15*t)
def foley(scene,path):
 values=[[0.,0.] for _ in range(int(D*R))]
 rg=random.Random(721)
 for at,kind,gain,pan in FX[scene]:
  off=int(at*R)
  for i in range(min(int(R*lengths[kind]),len(values)-off)):
   t=i/R; g=sound(kind,t,rg.uniform(-1,1))*gain*min(1,t/.008)
   values[off+i][0]+=g*math.sqrt(.5-pan*.5)
   values[off+i][1]+=g*math.sqrt(.5+pan*.5)
 with wave.open(str(path),'wb') as w:
  w.setparams((2,2,R,0,'NONE','not compressed'))
  w.writeframes(b''.join(struct.pack('<hh',*(round(max(-.999,min(.999,x))*32767) for x in pair)) for pair in values))
def mix(scene, directory):
 source=directory/(scene+'-flow.mp4')
 fx=directory/(scene+'-foley.wav');foley(scene,fx)
 streams=[str(source),str(fx)]+[str(VOICE/(stem+'.mp3')) for stem,_ in REC[scene]]
 narration=directory/('gemini-'+scene+'.wav')
 cues=list(REC[scene])
 if narration.exists():
  streams.append(str(narration)); cues.append(('gemini',.85))
 cmd=['ffmpeg','-nostdin','-loglevel','error','-y']
 for file in streams:cmd+=['-i',file]
 filters=['[0:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=55,acompressor=threshold=0.25:ratio=2.5:attack=12:release=120,volume='+('0.67' if cues else '0.88')+'[bed]',
          '[1:a]volume=0.8[fx]']
 mix_inputs=['[bed]','[fx]']
 for i,(stem,at) in enumerate(cues,2):
  delay=int(at*1000)
  filters.append(f'[{i}:a]highpass=f=78,loudnorm=I=-17:TP=-2:LRA=8,aresample=48000,pan=stereo|c0=c0|c1=c0,adelay={delay}:all=1[v{i}]')
  mix_inputs.append(f'[v{i}]')
 filters.append(''.join(mix_inputs)+f'amix=inputs={len(mix_inputs)}:duration=first:normalize=0,alimiter=limit=0.83:level=false:latency=1,afade=t=out:st=9.92:d=0.08[master]')
 OUT.mkdir(parents=True,exist_ok=True)
 cmd+=['-filter_complex',';'.join(filters),'-map','0:v:0','-map','[master]','-t','10.0',
       '-c:v','libx264','-preset','slow','-crf','23','-pix_fmt','yuv420p',
       '-c:a','aac','-b:a','144k','-movflags','+faststart','-map_metadata','-1',str(OUT/(scene+'.mp4'))]
 subprocess.run(cmd,check=True)
if __name__=='__main__':
 p=argparse.ArgumentParser()
 p.add_argument('source_dir',type=Path);p.add_argument('scenes',nargs='*',choices=list(REC))
 a=p.parse_args()
 for s in a.scenes or REC: mix(s,a.source_dir)
