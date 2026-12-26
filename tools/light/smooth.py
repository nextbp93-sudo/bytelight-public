# Average face normals across seams; keep a crease only where faces turn past the limit.
import json,struct,sys,math
from collections import defaultdict
def run(f,limit):
    raw=bytearray(open(f,'rb').read()); n=struct.unpack('<I',raw[12:16])[0]; j=json.loads(bytes(raw[20:20+n])); base=28+n
    cos=math.cos(math.radians(limit))
    for m in j['meshes']:
      for p in m['primitives']:
        A=j['accessors']
        def loc(i,size):
            a=A[i];v=j['bufferViews'][a['bufferView']];return base+v.get('byteOffset',0)+a.get('byteOffset',0),v.get('byteStride',size),a['count']
        o,s,c=loc(p['attributes']['POSITION'],12);P=[struct.unpack_from('<3f',raw,o+s*i) for i in range(c)]
        ct=A[p['indices']]['componentType'];f2,sz={5123:('<H',2),5125:('<I',4)}[ct]
        o,s,c=loc(p['indices'],sz);I=[struct.unpack_from(f2,raw,o+s*i)[0] for i in range(c)]
        key=[tuple(round(x,5) for x in q) for q in P]
        faces=defaultdict(list);own=defaultdict(lambda:[0,0,0])
        for t in range(0,len(I),3):
            a,b,d=(P[I[t+k]] for k in range(3))
            u=[b[k]-a[k] for k in range(3)];v=[d[k]-a[k] for k in range(3)]
            r=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
            l=math.hypot(*r)
            if l<1e-14:continue
            for k in range(3):
                faces[key[I[t+k]]].append((r,l))
                for q in range(3):own[I[t+k]][q]+=r[q]
        o,s,c=loc(p['attributes']['NORMAL'],12)
        for i in range(c):
            w=own[i];l=math.hypot(*w)
            if l<1e-14:continue
            w=[x/l for x in w];z=[0,0,0]
            for r,h in faces[key[i]]:
                if sum(r[q]*w[q] for q in range(3))/h>=cos:
                    for q in range(3):z[q]+=r[q]
            h=math.hypot(*z) or 1
            struct.pack_into('<3f',raw,o+s*i,*[x/h for x in z])
    open(f,'wb').write(raw);print(f,'ok')
people=['Ash','Jaclyn','AshSilk','JaclynSilk']
for k in people:run('cottage/'+k+'.glb',100)
for k in ['Birch','Beech','Maple','Scots','Fir','OldOak','Willow','Rock','Cream','Wicker','Hortensia','Lemon','Fern','Pink','Tub','Basin','Loo','Copper','Pitcher','Light']:
    try:run('cottage/'+k+'.glb',62)
    except Exception as e:print(k,e)
