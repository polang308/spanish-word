"""words.txt에 새로 생긴 단어와 예문만 음성으로 만들어 voice-Day.json에 더한다. 이미 있는 음성은 건드리지 않는다."""
import base64,glob,json,os,re,subprocess,sys,tarfile,unicodedata,urllib.request
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));M=os.environ.get('MODELS',os.path.join(ROOT,'.models'))
URL='https://github.com/k2-fsa/sherpa-onnx/releases/download/'
SR=24000;SID=28  # Kokoro ef_dora
items=json.loads(subprocess.run(['node',ROOT+'/tools/items.js'],capture_output=True,check=True,text=True).stdout)
vf=lambda d:f'{ROOT}/voice-{d}.json'
have={d:(json.load(open(vf(d),encoding='utf8')) if os.path.exists(vf(d)) else {}) for d in {x['d'] for x in items}}
todo=[(x['d'],k,t) for x in items for k,t in(('w',x['w']),('x',x['x'])) if t and t not in have[x['d']]]
todo=list(dict.fromkeys(todo))
if '--count' in sys.argv:print(f'todo={len(todo)}');sys.exit()
print('새로 만들 음성',len(todo))
if not todo:sys.exit()
import numpy as np,sherpa_onnx as so
def model(name,url):
    d=os.path.join(M,name)
    if not os.path.isdir(d):
        os.makedirs(M,exist_ok=True);p=d+'.tar.bz2';urllib.request.urlretrieve(URL+url,p)
        with tarfile.open(p) as f:f.extractall(M,filter='data')
        os.remove(p)
    return d
k=model('kokoro-multi-lang-v1_0','tts-models/kokoro-multi-lang-v1_0.tar.bz2');w=model('sherpa-onnx-whisper-small','asr-models/sherpa-onnx-whisper-small.tar.bz2')
T=os.cpu_count() or 2
tts=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=k+'/model.onnx',voices=k+'/voices.bin',tokens=k+'/tokens.txt',data_dir=k+'/espeak-ng-data',lang='es'),num_threads=T),silence_scale=1.0,max_num_sentences=1))
asr=so.OfflineRecognizer.from_whisper(encoder=w+'/small-encoder.int8.onnx',decoder=w+'/small-decoder.int8.onnx',tokens=w+'/small-tokens.txt',language='es',task='transcribe',num_threads=T)
NUM={x['ko']:x['w'] for x in items if x['ko'].isdigit()}
def norm(t):
    t=re.sub(r'\d+',lambda m:NUM.get(m[0],m[0]),t);t=''.join(c for c in unicodedata.normalize('NFD',t.lower()) if not unicodedata.combining(c));return re.sub(r'[^a-z0-9]','',t)
def dist(a,b):
    p=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        q=[i]
        for j,y in enumerate(b,1):q.append(min(p[j]+1,q[-1]+1,p[j-1]+(x!=y)))
        p=q
    return p[-1]/max(1,len(a))
syn=lambda t,sp:np.array(tts.generate(t,sid=SID,speed=sp).samples,'f')
smooth=lambda y:np.convolve(y,np.ones(240)/240,'same')
env=lambda y:np.sqrt(smooth(y**2))
def trim(y):
    i=np.where(env(y)>.008)[0]
    if not len(i):raise RuntimeError('소리가 비어 있음')
    y=y[max(0,i[0]-600):min(len(y),i[-1]+1400)].copy();f=min(200,len(y)//4);y[:f]*=np.linspace(0,1,f);y[-600:]*=np.linspace(1,0,600);return y
CAR=('Escucha bien esta palabra; ','Escucha bien esta palabra: ')
def cut(t,sp,c):  # 짧은 말은 따로 읽히면 뭉개져서, 문장 속에서 읽힌 다음 그 부분만 잘라 낸다
    y=syn(CAR[c]+t.rstrip('.')+'.',sp);s=SR/(1.1*sp);a,b=int(1.6*s),int(1.98*s);return trim(y[a+int(np.argmin(smooth(env(y)[a:b]))):])
REF=trim(syn('Escucha bien esta palabra.',.85))
def score(t,y,c):
    z=np.concatenate([np.zeros(SR//2,'f'),*([REF,np.zeros(4000,'f')] if c else []),y,np.zeros(SR//2,'f')]);s=asr.create_stream();s.accept_waveform(SR,z);asr.decode_stream(s);h=norm(s.result.text)
    return dist(norm(t),h.split('palabra',1)[-1] if c else h),s.result.text.strip()
def mp3(y,slow):
    v=y[env(y)>.01];y=y*(.12/np.sqrt(np.mean(v**2)));y=y*min(1,.95/np.abs(y).max());y=np.concatenate([np.zeros(int(SR*.15),'f'),y,np.zeros(int(SR*.25),'f')])
    return subprocess.run(['ffmpeg','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-',*(['-af',f'atempo={slow}'] if slow<1 else []),'-c:a','libmp3lame','-b:a','48k','-f','mp3','-'],input=y.astype('<f4').tobytes(),capture_output=True,check=True).stdout
bad=[]
for d,kind,t in todo:
    best=None
    for sp,c in(((.77,1),(.85,1),(.77,2),(.9,1),(1,1)) if kind=='w' else ((.78,0),(.86,0),(.9,1),(.9,0),(.82,1))):
        y=cut(t,sp,c-1) if c else trim(syn(t,sp));e,h=score(t,y,c)
        if best is None or e<best[0]-.02:best=(e,h,y,sp)
        if e<=.01:break
    have[d][t]=base64.b64encode(mp3(best[2],max(.8,round(.8/best[3],2)) if best[3]>=.9 else 1)).decode()
    if best[0]>.1:bad.append((t,best[1]))
    print(d,t,'|',best[1],round(best[0],2),flush=True)
for d in {x[0] for x in todo}:json.dump(have[d],open(vf(d),'w',encoding='utf8'),ensure_ascii=False)
print('끝. 들어 볼 것:',bad)
