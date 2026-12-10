#!/usr/bin/env python3
"""Offline assembly of silent Flow video, timed Gemini takes and optional effects."""
import argparse,base64,hashlib,json,os,re,subprocess,sys,urllib.error,urllib.request,wave
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
WORK=ROOT/"media/night"
MANIFEST=ROOT/"web/assets/cinematics/night-scenes.json"
CONFIG=json.loads((WORK/"cues.json").read_text(encoding="utf-8"))
MODEL="gemini-3.8-flash-tts"

def duration(path):
    value=subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=nw=1:nk=1",str(path)],text=True)
    return float(value.strip())

def outputs(doc):
    if isinstance(doc,dict):
        if doc.get("type")=="audio" and isinstance(doc.get("data"),str):yield doc
        if isinstance(doc.get("output_audio"),dict) and "data" in doc["output_audio"]:yield doc["output_audio"]
        for v in doc.values(): yield from outputs(v)
    elif isinstance(doc,list):
        for entry in doc: yield from outputs(entry)

def save_wave(data,mime,out):
    if data[:4]==b"RIFF" and data[8:12]==b"WAVE":
        out.write_bytes(data)
        with wave.open(str(out)) as f:
            if f.getnframes()==0: raise ValueError("Audio WAV vacío")
        return
    if not mime or not re.match(r"audio/(?:L16|pcm|raw)\b",mime,re.I):
        raise ValueError("Formato de audio inesperado: "+str(mime))
    rate=re.search(r"rate=(\d+)",mime)
    with wave.open(str(out),"wb") as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(int(rate[1]) if rate else 24000);f.writeframes(data)

def generate(cues,execute):
    pending=[]
    for c in cues:
        voice=CONFIG["voices"][c["who"]]
        signature=hashlib.sha256(json.dumps([MODEL,voice,c["style"],c["text"]],ensure_ascii=False).encode()).hexdigest()
        out=WORK/"voices"/(c["id"]+".wav")
        mark=out.with_suffix(".sha256")
        if out.exists() and mark.exists() and mark.read_text().strip()==signature:
            print(c["id"], "cache");continue
        pending.append((c,voice,out,mark,signature))
        print(c["id"],voice,"nueva toma")
    if not execute:
        print(len(pending),"solicitudes previstas; no se llamó a la API.");return
    if not pending:return
    key=os.environ.get("GEMINI_API_KEY","").strip()
    if not key:raise SystemExit("Falta GEMINI_API_KEY en un proyecto autorizado. No se hizo ninguna solicitud.")
    for c,voice,out,mark,signature in pending:
        payload={"model":MODEL,"input":[{"type":"user_input","content":[{"type":"text","text":c["text"],"annotations":[{"type":"speech_metadata","style":c["style"]}]}]}],"response_format":{"type":"audio"},"generation_config":{"speech_config":[{"voice":voice}]}}
        req=urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/interactions",data=json.dumps(payload).encode(),headers={"x-goog-api-key":key,"Content-Type":"application/json"},method="POST")
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self,*args,**kwargs):return None
        try:
            with urllib.request.build_opener(NoRedirect).open(req,timeout=65) as r:doc=json.load(r)
        except urllib.error.HTTPError as e:
            raise SystemExit(f"Gemini devolvió HTTP {e.code}; sin reintentos ni credenciales en el registro.") from None
        audio=next(outputs(doc),None)
        if not audio:raise SystemExit("Gemini no devolvió audio; confirma que el modelo y el proyecto están habilitados.")
        out.parent.mkdir(parents=True,exist_ok=True)
        tmp=out.with_suffix(".tmp")
        save_wave(base64.b64decode(audio["data"],validate=True),audio.get("mime_type") or audio.get("mimeType"),tmp)
        tmp.replace(out);mark.write_text(signature+"\n")
        print("guardado",out.name)

def mix(scene):
    src=WORK/"flow"/(scene+".mp4")
    if not src.is_file():raise SystemExit("Falta el MP4 mudo de Flow para "+scene)
    total=duration(src);inputs=[];graph=[]
    for c in CONFIG["scenes"][scene]["cues"]:
        f=WORK/"voices"/(c["id"]+".wav")
        if not f.is_file():raise SystemExit("Falta la toma "+c["id"])
        d=duration(f);start=float(c["at"]); until=float(c["until"])
        if start+d>min(total,until)+.045:
            raise SystemExit(f"La toma {c['id']} dura {d:.2f}s: excede su plano; ajusta el corte o la interpretación, no se recorta ni acelera.")
        inputs.append(f);k=len(inputs)
        graph.append(f"[{k}:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-18:LRA=7:TP=-2,aresample=48000,adelay={round(start*1000)}:all=1[v{k}]")
    effects=WORK/"fx"/(scene+".wav")
    if effects.exists():
        inputs.append(effects);k=len(inputs)
        graph.append(f"[{k}:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.38[v{k}]")
    if not inputs: raise SystemExit("No hay mezcla para esta escena.")
    graph.append("".join(f"[v{i}]" for i in range(1,len(inputs)+1))+f"amix=inputs={len(inputs)}:normalize=0,alimiter=limit=0.89,apad[aout]")
    relative=f"assets/cinematics/final/{scene}.mp4"
    out=ROOT/"web"/relative;out.parent.mkdir(parents=True,exist_ok=True)
    tmp=out.with_name(out.stem+".tmp.mp4")
    cmd=["ffmpeg","-loglevel","error","-y","-i",str(src)]
    for f in inputs:cmd+=["-i",str(f)]
    cmd+=["-filter_complex",";".join(graph),"-map","0:v:0","-map","[aout]","-c:v","libx264","-pix_fmt","yuv420p","-preset","fast","-crf","20","-c:a","aac","-b:a","192k","-t",f"{total:.4f}","-movflags","+faststart",str(tmp)]
    subprocess.run(cmd,check=True);tmp.replace(out)
    manifest=json.loads(MANIFEST.read_text());manifest[scene]=relative
    m=MANIFEST.with_suffix(".tmp");m.write_text(json.dumps(manifest,indent=2)+"\n");m.replace(MANIFEST)
    print("Listo",out.relative_to(ROOT))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action",choices=("plan","voice","mix"))
    parser.add_argument("--scene",choices=CONFIG["scenes"])
    parser.add_argument("--execute",action="store_true",help="Autoriza explícitamente una llamada TTS facturable.")
    args=parser.parse_args()
    if args.action=="mix":
        if not args.scene:parser.error("mix requiere --scene")
        mix(args.scene);return
    s=[CONFIG["scenes"][args.scene]] if args.scene else CONFIG["scenes"].values()
    generate([c for scene in s for c in scene["cues"]],args.action=="voice" and args.execute)
if __name__=="__main__":main()
