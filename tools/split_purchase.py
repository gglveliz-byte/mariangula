#!/usr/bin/env python3
"""Use the original departure scene and separate the purchase from the following scare."""
import argparse
from pathlib import Path
import subprocess
root=Path(__file__).resolve().parent.parent
out=root/'web/assets/cinematics/final'
p=argparse.ArgumentParser()
p.add_argument('source_flow',type=Path, help='10s original Flow export of the sweets stall')
args=p.parse_args()
def ff(*xs):
 subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y',*map(str,xs)],check=True)
ff('-i',root/'cinematicas/cinematica salida de casa .mp4',
   '-map','0:v:0','-map','0:a:0','-af','volume=5dB,alimiter=limit=0.89:level=false',
   '-c:v','libx264','-crf','22','-preset','medium','-pix_fmt','yuv420p','-c:a','aac','-b:a','112k',
   '-movflags','+faststart',out/'salida.mp4')
ff('-i',out/'panico.mp4','-t','7.10','-map','0:v:0','-map','0:a:0',
   '-c:v','copy','-af','afade=t=out:st=7.055:d=0.045','-c:a','aac','-b:a','144k','-movflags','+faststart',out/'compra.mp4')
ff('-ss','6.64','-i',args.source_flow,
   '-i',root/'web/assets/audio/voices/mariangula_gaste_01.mp3',
   '-filter_complex',
   '[0:v]crop=480:270:0:12,scale=640:360:flags=lanczos,setsar=1[v];'
   '[0:a]aresample=48000,volume=0.59,afade=t=out:st=3.08:d=0.22[room];'
   '[1:a]highpass=f=78,loudnorm=I=-17:TP=-2:LRA=8,aresample=48000,'
   'pan=stereo|c0=c0|c1=c0,adelay=500:all=1[voz];'
   '[room][voz]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.83:level=false:latency=1[a]',
   '-map','[v]','-map','[a]','-t','3.35','-c:v','libx264','-crf','21','-preset','medium',
   '-pix_fmt','yuv420p','-c:a','aac','-b:a','144k','-movflags','+faststart',out/'susto.mp4')
