"""Синхронизация игровой музыки и событий боя с готовой видеодорожкой."""
from pathlib import Path
import json
import re
import subprocess
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe

ff = get_ffmpeg_exe()
tmp = Path('output/trailer')
sample_rate = 48000
timeline = json.loads((tmp/'sound.json').read_text(encoding='utf-8'))
samples = timeline['total'] * sample_rate // 30
sounds = Path('src/sound.ts').read_text(encoding='utf-8')
cuts = {key: (int(start)*48, int(length)*48) for key, start, length in
        re.findall(r'(\w+): \[(\d+), (\d+)\]', sounds)}

def decode(file):
    raw = subprocess.check_output([ff,'-v','error','-i','public/audio/'+file,
                                   '-f','f32le','-ar',str(sample_rate),'-ac','2','-'])
    return np.frombuffer(raw, dtype='<f4').reshape(-1, 2)

music = decode('boss.mp3')[:samples]
fx = decode('effects.wav')
level = np.array([0, 0.1, 1.53, 1.66, 4.8, 5, 14.85, 15, 16.4, 16.66, 29.9, 30, 31.6, 31.66, 36.5, 36.66, 38.5, 39.9, 40])
gain = np.array([0, 0.94, 1.0, 1.4, 1.4, 1.25, 1.25, 1.45, 1.45, 1.32, 1.32, 1.43, 1.43, 1.22, 1.22, 1.44, 1.44, 0.03, 0])
mix = music * np.interp(np.arange(samples)/sample_rate, level, gain)[:,None]

# Одновременный взмах по нескольким врагам звучит как один удар.
last={}
weights={'menu':.24,'jump':.58,'start':.53,'swing':.38,'hit':.59,'heavy':.68,'ko':.61,
         'break':.64,'clear':.73,'parry':.45,'special':.7,'grab':.56}
for frame, key, x, volume in timeline['sounds']:
    if key not in cuts or (frame-last.get(key,-1000)<2.5):
        continue
    last[key]=frame
    pos=round(frame*sample_rate/30)
    start,length=cuts[key]
    effect=fx[start:start+min(length,samples-pos)]
    pan=np.clip((x-480)/1100,-.4,.4)
    if pos<samples:
        mix[pos:pos+len(effect)] += effect*volume*weights.get(key,.5)*np.array([1-pan,1+pan])
mix=.958*np.tanh(mix*1.12)
peak=np.max(np.abs(mix))
rms=np.mean(mix**2)**.5
print('Audio:',round(20*np.log10(peak),1),'dBFS /',round(20*np.log10(rms),1),'dB RMS')
out=tmp/'draft.mp4' if timeline.get('draft') else Path('release/Ночной квартал — трейлер.mp4')
out.parent.mkdir(exist_ok=True)
subprocess.run([ff,'-v','error','-y','-i',str(tmp/'game.mp4'),'-f','f32le','-ar','48000',
                '-ac','2','-i','pipe:0','-c:v','copy','-c:a','aac','-b:a','224k',
                '-movflags','+faststart','-metadata','title=Ночной квартал',str(out)],
               input=mix.astype('<f4').tobytes(),check=True)
print(round(out.stat().st_size/1048576,1),'MiB')
