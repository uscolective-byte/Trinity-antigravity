#!/usr/bin/env python3
"""Independent Python-integer oracle: sends held-out randomized inputs to actual JS tool.
Run from Trinity/: python3 scripts/verify-number-base.py. No network/model calls.
"""
import json, random, subprocess
from pathlib import Path
RNG=random.Random(20261225010431)
ALPHABET='0123456789abcdefghijklmnopqrstuvwxyz'
def render(n,b):
    sign='-' if n<0 else '';n=abs(n);out=''
    while n: n,r=divmod(n,b);out=ALPHABET[r]+out
    return sign+(out or '0')
def add(n,source,target,twos=False,width=None,upper=False,decorate=False):
    value=render(n,source)
    if decorate:
        sign='-' if n<0 else '+'; body=value.lstrip('-')
        if RNG.choice([True,False]):body='_'.join(body)
        prefix={2:'0b',8:'0o',16:'0x'}.get(source,'') if RNG.choice([True,False]) else ''
        value=' '+sign+prefix+body+' '
    args={'value':value,'from_base':source,'to_base':target,'twos_complement':twos,'bit_width':width,'uppercase':upper}
    if twos: expected=render(n%(1<<width),2).zfill(width)
    else:
        s=render(n,target); expected=(('-' if n<0 else '')+s.lstrip('-').zfill(width)) if width else s
    if upper: expected=expected.upper()
    return {'args':args,'decimal_exact':str(n),'result':expected}
cases=[]
for i in range(144):
    b=RNG.randint(2,36); t=RNG.randint(2,36); bits=RNG.randint(1,1800);n=RNG.getrandbits(bits)*RNG.choice([-1,1]);digits=len(render(n,t).lstrip('-'));width=digits+RNG.randint(0,20) if i%3==0 else None
    if width and width>4096:width=None
    # Decoration with underscores only for bounded input.
    cases.append(add(n,b,t,width=width,upper=bool(i%2),decorate=(i%5==0)))
for i in range(96):
    width=RNG.randint(1,4096);half=1<<(width-1);n=RNG.randrange(-half,half);b=RNG.choice([10,16,36]);cases.append(add(n,b,2,True,width,decorate=i%7==0))
for n in [0,-1,1,2**4095-1,-(2**4095)]:
    cases.append(add(n,16,2,True,4096))
cases.extend([add(0xA71DB6C34,16,2),add(0b11010010101101101010101,2,16,upper=True)])
invalid=[{'value':'2_1','from_base':2,'to_base':16},{'value':'1__0','from_base':2,'to_base':10},{'value':'0xFF','from_base':8,'to_base':10},{'value':'-129','from_base':10,'to_base':2,'bit_width':8,'twos_complement':True},{'value':'11111','from_base':2,'to_base':2,'bit_width':4},{'value':'z'*4096,'from_base':36,'to_base':2}]
root=Path(__file__).resolve().parents[1]
# Run the actual registered tool, with no external bindings, via normal dispatch.
js="""import {runTool} from './src/tools.js';let s='';for await(const c of process.stdin)s+=c;const cases=JSON.parse(s);const results=[];for(const a of cases){try{const r=await runTool({},null,'convert_number_base',a);results.push({ok:true,decimal_exact:r.decimal_exact,result:r.result});}catch(e){results.push({ok:false});}}console.log(JSON.stringify(results));"""
inputs=[v['args'] for v in cases]+invalid
p=subprocess.run(['node','--input-type=module','-e',js],cwd=root,input=json.dumps(inputs),text=True,capture_output=True,check=True,timeout=60)
results=json.loads(p.stdout);assert len(results)==len(inputs)
for i,(c,r) in enumerate(zip(cases,results)):
    assert r=={'ok':True,'decimal_exact':c['decimal_exact'],'result':c['result']},f'reference mismatch at case {i}'
assert all(r=={'ok':False} for r in results[len(cases):])
print(json.dumps({'oracle':'Python integer independent divmod','valid_cases':len(cases),'invalid_cases':len(invalid),'matched':len(inputs),'total':len(inputs),'live_model_calls':0},sort_keys=True))
