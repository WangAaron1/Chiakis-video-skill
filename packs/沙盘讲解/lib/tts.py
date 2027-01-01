import asyncio, json, subprocess, sys, os
import edge_tts
OUT = sys.argv[1]
VOICE = 'zh-CN-XiaoyiNeural'
LINES = [
    (0.4, '主人，欢迎回到猫窝～'),
    (4.2, '我是哈基米，你的星光小猫娘。'),
    (7.4, '每一颗星，都是一个节点。'),
    (11.2, '把它们连起来，就是 Crossnode。'),
    (15.6, '不管哪个模型、哪台机器，我都帮主人串起来！'),
    (25.4, '今天也一起加油吧！'),
]
async def main():
    os.makedirs(OUT, exist_ok=True)
    cues = []
    for i, (t, text) in enumerate(LINES):
        p = os.path.join(OUT, f'l{i}.mp3')
        await edge_tts.Communicate(text, VOICE, rate='+5%', pitch='+8Hz').save(p)
        d = float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p],capture_output=True,text=True).stdout.strip() or 0) if False else None
        cues.append({'t': t, 'text': text, 'file': p})
    # durations via ffmpeg
    for c in cues:
        r = subprocess.run(['ffmpeg','-hide_banner','-i',c['file']],capture_output=True,text=True)
        import re
        m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', r.stderr)
        c['d'] = round(int(m[1])*3600+int(m[2])*60+float(m[3]), 2)
    inputs, filt = [], []
    for i, c in enumerate(cues):
        inputs += ['-i', c['file']]
        ms = int(c['t']*1000)
        filt.append(f'[{i}:a]adelay={ms}|{ms},aresample=48000[a{i}]')
    mix = ''.join(f'[a{i}]' for i in range(len(cues)))
    fc = ';'.join(filt) + f';{mix}amix=inputs={len(cues)}:normalize=0,apad=whole_dur=30,atrim=0:30[out]'
    subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error',*inputs,'-filter_complex',fc,'-map','[out]','-ac','2',os.path.join(OUT,'voice.wav')],check=True)
    json.dump([{k:c[k] for k in ('t','d','text')} for c in cues], open(os.path.join(OUT,'cues.json'),'w',encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps([{k:c[k] for k in ('t','d')} for c in cues]))
asyncio.run(main())
