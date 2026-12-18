"""Render the live tour in locked 30 fps steps via Playwright + Chrome WebCodecs.
Run from project root, following npm run build. Does not require a web server.
"""
from pathlib import Path
import base64, struct, sys, time, tempfile
from playwright.sync_api import sync_playwright

U = lambda *a: struct.pack('>' + 'I' * len(a), *a)
H = lambda *a: struct.pack('>' + 'H' * len(a), *a)
def box(tag, *data):
    payload = b''.join(data)
    return U(8+len(payload))+tag.encode('ascii')+payload

def full(tag, *data, flags=0):
    return box(tag,U(flags),*data)

def index(width,height,sizes,keys,config,offset):
    # AVCC, a single contiguous chunk, no reordering (checked at capture).
    n=len(sizes)
    matrix=U(65536,0,0,0,65536,0,0,0,1<<30)
    clock=U(0,0,30000,n*1000)
    movie=full('mvhd',clock,U(65536),H(256),bytes(10),matrix,bytes(24),U(2))
    track=full('tkhd',U(0,0,1,0,n*1000),bytes(16),matrix,U(width<<16,height<<16),flags=7)
    handler=full('hdlr',U(0),b'vide',bytes(12),b'Video\x00')
    refs=box('dinf',full('dref',U(1),full('url ',flags=1)))
    entry=box('avc1',bytes(6),H(1),bytes(16),H(width,height),U(72<<16,72<<16,0),
              H(1),bytes(32),H(24,65535),box('avcC',config))
    stbl=box('stbl',full('stsd',U(1),entry),full('stts',U(1,n,1000)),
             full('stss',U(len(keys),*keys)),full('stsc',U(1,1,n,1)),
             full('stsz',U(0,n,*sizes)),full('stco',U(1,offset)))
    info=box('minf',full('vmhd',bytes(8),flags=1),refs,stbl)
    media=box('mdia',full('mdhd',clock,H(0x55c4,0)),handler,info)
    return box('moov',movie,box('trak',track,media))

capture = """async ([limit,continuous])=>{
 const engine=window.__exhibit
 engine.renderer.setAnimationLoop(null)
 engine.ratioCap=2
 engine.resize()
 const canvas=engine.renderer.domElement, tour=engine.tour
 tour.onTime=tour.onChange=null
 tour.start(continuous)
 const config={codec:'avc1.640028',width:canvas.width,height:canvas.height,bitrate:22000000,
   framerate:30,latencyMode:'realtime',avc:{format:'avc'}}
 const support=await VideoEncoder.isConfigSupported(config)
 if(!support.supported)throw Error('H.264 high profile required')
 const count=limit||tour.duration*30
 let failure,records=[],header=null,previous=-1,chunk=[]
 const encode=new VideoEncoder({error(e){failure=e},output(c,meta){
   if(!header&&meta.decoderConfig?.description)header=Array.from(new Uint8Array(meta.decoderConfig.description))
   records.push([c.timestamp,c.byteLength,c.type==='key'])
   const buf=new Uint8Array(c.byteLength)
   c.copyTo(buf)
   chunk.push(buf)
 }})
 encode.configure(config)
 async function send(){
    const blob=new Blob(chunk)
    chunk=[]
    const reader=new FileReader()
    await new Promise((ok,fail)=>{reader.onload=ok;reader.onerror=fail;reader.readAsDataURL(blob)})
    await pushBytes(reader.result.split(',')[1],records.length)
 }
 for(let i=0;i<count;i++){
   if(failure)throw failure
   tour.seek(i/30)
   const shot=tour.current.index
   const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/30),duration:33333})
   encode.encode(frame,{keyFrame:shot!==previous || i%60===0})
   previous=shot
   frame.close()
   if(encode.encodeQueueSize>3)await new Promise(ok=>encode.addEventListener('dequeue',ok,{once:true}))
   if(i%26===25)await send()
 }
 await encode.flush()
 encode.close()
 await send()
 return {records,header,count,width:canvas.width,height:canvas.height}
}"""

def render(dest,limit,continuous=False):
    t=time.time()
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p, dest.open('wb') as f:
        f.write(box('ftyp',b'isom',U(512),b'isomiso2avc1mp41'))
        cursor=f.tell()
        f.write(U(0)+b'mdat')
        def receive(data,n):
            f.write(base64.b64decode(data))
            if n%104<26: print(n,round(time.time()-t,2),'sec',flush=True)
        html=Path('portable/九龙城寨1988.html').read_text()
        pagefile=Path(tmp)/'tour.html'
        # Expose the director in the export copy only, never in the public exhibit.
        import re
        html=re.sub(r'(document.getElementById\("hud"\),)(\w+)\)',r'\1window.__exhibit=\2)',html)
        assert 'window.__exhibit=' in html
        pagefile.write_text(html)
        browser=p.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling'])
        page=browser.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.context.set_offline(True)
        page.expose_function("pushBytes",receive)
        page.goto(pagefile.as_uri(),timeout=60000)
        page.wait_for_selector(".ready",timeout=60000)
        assert not errors,errors[:1]
        print('Ready',round(time.time()-t,2),flush=True)
        result=page.evaluate(capture,[limit,continuous])
        browser.close()
        assert not errors,errors[:1]
        frames=result['records']
        assert result['count']==len(frames), (len(frames),result['count'])
        assert (result['width'],result['height'])==(1920,1080)
        sizes,keys=[],[]
        for i,(timestamp,size,key) in enumerate(frames):
            assert abs(timestamp-i*1e6/30)<1,(timestamp,i)
            sizes.append(size)
            if key: keys.append(i+1)
        assert f.tell()==cursor+8+sum(sizes)
        f.write(index(1920,1080,sizes,keys,bytes(result['header']),cursor+8))
        f.seek(cursor)
        f.write(U(sum(sizes)+8))
        print('Frames:',len(sizes),'IDR:',len(keys),'bytes:',sum(sizes),'time:',time.time()-t)
if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('picture',type=Path)
    parser.add_argument('frames',type=int,nargs='?',default=0)
    parser.add_argument('--flight',action='store_true')
    args=parser.parse_args()
    render(args.picture,args.frames,args.flight)
