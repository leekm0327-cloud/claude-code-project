import bpy,bmesh,math,sys,random
from mathutils import Vector,noise
kind,res,spp,outp=sys.argv[-4],int(sys.argv[-3]),int(sys.argv[-2]),sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection
def mat(name,col,rough=.8,bump=None,tex=None,spec=.3):
    m=bpy.data.materials.new(name); m.use_nodes=True; N,L=m.node_tree.nodes,m.node_tree.links; b=N['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec
    return m,N,L,b
def noisy(N,L,b,scale,strength,dist,stretch=(1,1,1),colors=None,detail=8):
    tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch; n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; L.new(tc.outputs['Object'],mp.inputs[0]); L.new(mp.outputs[0],n.inputs['Vector'])
    bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=strength; bp.inputs['Distance'].default_value=dist; L.new(n.outputs['Fac'],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    if colors: r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.7; r.color_ramp.elements[0].color=(*colors[0],1); r.color_ramp.elements[1].color=(*colors[1],1); L.new(n.outputs['Fac'],r.inputs[0]); L.new(r.outputs[0],b.inputs['Base Color'])
pulp,N,L,b=mat('pulp',(.86,.85,.82),.75); noisy(N,L,b,9,.12,.03)
kraft,N,L,b=mat('kraft',(.5,.33,.19),.85,spec=.15); noisy(N,L,b,5,.18,.03,colors=((.47,.30,.165),(.55,.365,.21)))
wood,N,L,b=mat('wood',(.72,.53,.34),.6); noisy(N,L,b,3,.08,.01,stretch=(.25,6,1),colors=((.66,.47,.29),(.78,.60,.40)))
def rr(w,h,r,n=14):  # 둥근 사각형, 변마다 점을 넉넉히
    p=[]; r=min(r,w/2-.01,h/2-.01)
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        p+=[(cx+r*math.cos(math.radians(a0+90*i/n)),cy+r*math.sin(math.radians(a0+90*i/n))) for i in range(n+1)]
    q=[]
    for i,a in enumerate(p):
        c=p[(i+1)%len(p)]; q.append(a); d=math.dist(a,c)
        if d>1:
            k=int(d/.35)
            q+=[(a[0]+(c[0]-a[0])*j/k,a[1]+(c[1]-a[1])*j/k) for j in range(1,k)]
    return q
def loft(name,rings,m,close=True,thick=0,off=0,dis=None,smooth=2):
    bm=bmesh.new(); V=[]
    base=rr(*rings[0][:3]); cnt=len(base)
    for w,h,r,z in rings:
        # 같은 매개변수로 점 수를 맞춤
        pts=rr(w,h,r); L_=[0]
        for i in range(len(pts)): L_.append(L_[-1]+math.dist(pts[i],pts[(i+1)%len(pts)]))
        # 모서리 각도 기준으로 다시 표본
        out=[]
        for i in range(cnt):
            a=base[i]; ang=(a[0]/rings[0][0],a[1]/rings[0][1]); 
            R0=rings[0][2]; sx=(w/2-r)/(rings[0][0]/2-R0); sy=(h/2-r)/(rings[0][1]/2-R0); cx=max(-(rings[0][0]/2-R0),min(rings[0][0]/2-R0,a[0])); cy=max(-(rings[0][1]/2-R0),min(rings[0][1]/2-R0,a[1])); k=r/R0
            out.append((cx*sx+(a[0]-cx)*k,cy*sy+(a[1]-cy)*k))
        V.append([bm.verts.new((*((x,y)),z)) for x,y in out])
    for A,B in zip(V,V[1:]):
        for i in range(cnt): bm.faces.new((A[i],A[(i+1)%cnt],B[(i+1)%cnt],B[i]))
    if close: bm.faces.new(V[-1])
    if dis:
        for k,ring in enumerate(V):
            for v in ring: dis(v,k)
    me=bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); o=bpy.data.objects.new(name,me); C.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth=True
    if thick: s=o.modifiers.new('s','SOLIDIFY'); s.thickness=thick; s.offset=off
    if smooth: s=o.modifiers.new('b','SUBSURF'); s.levels=s.render_levels=1
    return o
D=4.0
tray=[(20.6,13.4,2.7,-.35),(20.65,13.45,2.72,-.05),(20.5,13.3,2.65,.05),(19.9,12.7,2.35,.05),(19.6,12.4,2.2,-.1),(18.9,11.7,1.9,-1.6),(18.1,10.9,1.5,-D+.35),(17.7,10.5,1.3,-D+.04),(17.3,10.1,1.1,-D),(16.9,9.7,1.0,-D)]
lidr=[(20.6,12.9,2.7,-.35),(20.65,12.95,2.72,-.05),(20.5,12.8,2.65,.05),(19.9,12.2,2.35,.05),(19.6,11.9,2.2,-.1),(18.6,10.9,1.8,-1.7),(17.6,9.9,1.4,-2.25),(17.1,9.4,1.2,-2.4),(15.6,7.9,.9,-2.4),(15.35,7.65,.85,-2.32),(15.0,7.3,.8,-2.2),(14.7,7.0,.75,-2.18),(14.4,6.7,.7,-2.18)]
T=loft('tray',tray,pulp,thick=.12); Ld=loft('lid',lidr,pulp,thick=.12); Ld.location=(0,13.75,0)
def box(name,w,h,t,loc,m,bev=.08):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.scale=(w,h,t); bpy.ops.object.transform_apply(location=False,scale=True); o.data.materials.append(m); x=o.modifiers.new('b','BEVEL'); x.width=bev; x.segments=4; 
    for p in o.data.polygons: p.use_smooth=True
    return o
box('hinge',15.6,1.3,.12,(0,6.97,-.03),pulp,.05); box('tab',3.0,1.3,.14,(-.2,20.3,-.05),pulp,.06)
# 종이: 상자 안쪽에 맞춰 반듯하게 접어 넣고 위쪽 끝이 조금 올라옴
def pd(v,k):
    x,y,z=v.co; f=(1,1,.7,.4,.15,.08,.05,0,0)[k]
    n=noise.noise(Vector((x*.25,y*.25,3)))*.22+noise.noise(Vector((x*.9,y*.9,9)))*.05; v.co.z+=n*f
    d=Vector((x,y,0)).normalized(); cx,cy=abs(x)-7.3,abs(y)-3.9; w=max(0,min(1,cx/1.4))*max(0,min(1,cy/1.4))   # 모서리에서만 종이가 접힘
    t=math.atan2(cy,cx) if w else 0
    v.co-=d*(f*(.06+.05*noise.noise(Vector((x*.4,y*.4,z*.4+5))))+w*(1,1,1,.8,.5,.2,.1,0,0)[k]*.16*(1+math.sin(t*9)))
liner=[(19.35,12.2,2.15,.75),(19.3,12.12,2.1,.3),(19.15,11.95,2.0,-.3),(18.6,11.4,1.8,-1.6),(17.95,10.75,1.5,-D+.7),(17.6,10.4,1.3,-D+.25),(17.2,10.0,1.15,-D+.1),(16.4,9.2,.9,-D+.08),(15.8,8.6,.8,-D+.08)]
P=loft('paper',liner,kraft,thick=.03,dis=pd)
F=-D+.12
def outline(name,pts,t,m,bev=.05):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=t/2; cu.bevel_depth=bev; cu.bevel_resolution=3; s=cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,0,1)
    s.use_cyclic_u=True; o=bpy.data.objects.new(name,cu); C.objects.link(o); cu.materials.append(m); return o
def lerp(P,n=10):  # 부드러운 폭 변화
    o=[]
    for (x0,w0),(x1,w1) in zip(P,P[1:]):
        for i in range(n): t=i/n; s=t*t*(3-2*t); o.append((x0+(x1-x0)*t,w0+(w1-w0)*s))
    return o+[P[-1]]
K=.72; HW=.8*K
arc=[(7.1+HW*math.sin(math.radians(a)),HW*math.cos(math.radians(a))) for a in range(0,181,10)]
hd=lerp([(-3.0,.40),(1,.46),(7.1,HW)]); top=lerp([(-5.2,.9),(-4.7,.88),(-3.0,.40)])+hd[1:]
ed=[(-.9,-.6),(-.4,-.1),(.1,.4),(.6,.9)]; tn=[]
for i,(lo,hi) in enumerate(ed):
    tn+=[(-7.4,lo+.04),(-7.6,lo+.10),(-7.6,hi-.10),(-7.4,hi-.04)]
    if i<3: tn+=[(-5.35,hi),(-5.22,hi+.1),(-5.35,ed[i+1][0])]
fork=top+arc[1:-1]+[(x,-y) for x,y in reversed(top)]+tn
kn=lerp([(-7.7,.02),(-7.5,.24),(-7.1,.40),(-6.2,.56),(-3.0,.62),(-1.6,.42),(1,.46),(7.1,HW)]); knife=kn+arc[1:-1]+[(7.1,-HW),(1,-.46),(-1.6,-.42),(-3,-.5),(-7.35,-.42),(-7.6,-.30)]
fk=outline('fork',fork,.10,wood); kf=outline('knife',knife,.10,wood)
tilt=math.radians(9)
kf.rotation_euler=(tilt,0,0); kf.location=(.1,4.35,F+.35); fk.rotation_euler=(math.radians(4),0,0); fk.location=(.1,2.95,F+.2)
# 디저트: 실제 사진에서 오린 윗면을 그대로 쓰고, 두께만 주어 그림자가 지게 함
import cv2,numpy as np
def dessert(img,w,h,x,y,ang,ht,gain=1):
    a=cv2.imread(img,-1); H_,W_=a.shape[:2]; c=max(cv2.findContours((a[...,3]>128).astype(np.uint8),0,1)[0],key=cv2.contourArea)[:,0,:]; c=c[::max(1,len(c)//220)]
    uv=[(p[0]/W_,1-p[1]/H_) for p in c]; bm=bmesh.new(); lay=bm.loops.layers.uv.new(); lv=[]
    for sc,z in((1,ht),(1.0,ht-.12),(.9,0)): lv.append([bm.verts.new(((u-.5)*w*sc,(v-.5)*h*sc,z)) for u,v in uv])
    f=bm.faces.new(lv[0]); n=len(uv)
    for l,q in zip(f.loops,uv): l[lay].uv=q
    for A,B in zip(lv,lv[1:]):
        for i in range(n):
            j=(i+1)%n; g=bm.faces.new((A[i],A[j],B[j],B[i])); q=[.5+(uv[t][s]-.5)*.97 for t in (i,j) for s in (0,1)]
            for l,k in zip(g.loops,(0,2,2,0)): l[lay].uv=(q[k],q[k+1])
    bmesh.ops.triangulate(bm,faces=[f]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('d'); bm.to_mesh(me); o=bpy.data.objects.new('d',me); C.objects.link(o)
    m,N,L,b=mat('d',(1,1,1),.62,spec=.25); t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load('/tmp/p/'+img); t.image.alpha_mode='CHANNEL_PACKED'; t.interpolation='Cubic'; t.extension='EXTEND'; L.new(t.outputs[0],b.inputs['Base Color'])
    bw=N.new('ShaderNodeRGBToBW'); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.22; bp.inputs['Distance'].default_value=.12; L.new(t.outputs[0],bw.inputs[0]); L.new(bw.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    me.materials.append(m); o.location=(x,y,F); o.rotation_euler=(0,0,math.radians(ang)); return o
fin=lambda x,y,a,f='d_f1.png':dessert(f,3.75,8.1,x,y,a,1.9)
tart=lambda x,y,a,f='d_t3.png':dessert(f,7.7,7.5,x,y,a,2.0)
def bag(x,y,ang,z0,open_,seed,w=10.6,h=13.6):
    bm=bmesh.new(); nx,ny=130,160; G=[]
    ht=(2.15 if open_ else 1.75); cy=(.30 if open_ else -.05)*h
    def H(u,v):  # 디저트가 든 자리가 봉긋하고 가장자리는 납작함
        ex=max(0,1-abs(u)**(7 if open_ else 3.2)); lo=min(1,(v+1)/.55); up=1 if open_ else min(1,(1-v)/.7)
        q=ex**.9*(lo*lo*(3-2*lo))*(up*up*(3-2*up)); r_=noise.noise(Vector((u*2.2+seed,v*2.0,1)))*.30+noise.noise(Vector((u*5+seed,v*3.5,4)))*.10
        cr=(1-abs(noise.noise(Vector((u*1.7+seed*3,v*1.5+u*1.1,8)))))**10*.12
        return .06+q*(ht+r_*.8)+cr*(.25+q*.6)*(1 if open_ else 0)
    for j in range(ny+1):
        row=[]
        for i in range(nx+1):
            u,v=i/nx*2-1,j/ny*2-1; hh=H(u,v); px=u*w/2*(1-.035*min(1,hh/2)); py=v*h/2+(.10*noise.noise(Vector((u*2,seed,2))) if j==ny else 0); row.append(bm.verts.new((px,py,hh)))
        G.append(row)
    for j in range(ny):
        for i in range(nx): bm.faces.new((G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i]))
    b0=[bm.verts.new((u*w/2,v*h/2+(.35 if v>0 and open_ else 0),0)) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(b0)
    me=bpy.data.meshes.new('bag'); bm.to_mesh(me); o=bpy.data.objects.new('bag',me); C.objects.link(o); me.materials.append(kraft2)
    for p in me.polygons: p.use_smooth=True
    sd=o.modifiers.new('s','SOLIDIFY'); sd.thickness=.04; o.location=(x,y,z0); o.rotation_euler=(0,0,math.radians(ang))
    # 아래쪽 접힌 띠
    t=bpy.data.meshes.new('fold'); bm=bmesh.new(); A=[]
    for i in range(61):
        u=(i/60*2-1)*.985; A.append([bm.verts.new((u*w/2,-h/2+d,H(u,-1+2*d/h)+.05)) for d in (.02,.5,1.0,1.45)])
    for p,q in zip(A,A[1:]):
        for k in range(3): bm.faces.new((p[k],q[k],q[k+1],p[k+1]))
    bm.to_mesh(t); fo=bpy.data.objects.new('fold',t); C.objects.link(fo); t.materials.append(kraft2); sd=fo.modifiers.new('s','SOLIDIFY'); sd.thickness=.05; fo.location=o.location; fo.rotation_euler=o.rotation_euler
    for p in t.polygons: p.use_smooth=True
    return o
if kind=='bag':
    for o in list(C.objects): bpy.data.objects.remove(o)
    kraft2,N,L,b=mat('kraft2',(.6,.42,.25),.8,spec=.18); noisy(N,L,b,4,.10,.02,colors=((.58,.395,.225),(.64,.45,.27)))
    B0=-D-.12
    def pair(x,y,ang,f,dy,seed):
        a=math.radians(ang); bag(x,y,ang,B0,True,seed,11.0); d=f(x-math.sin(a)*dy,y+math.cos(a)*dy,ang); d.location.z=B0+.06
    pair(-6.2,5.6,3,lambda x,y,a:tart(x,y,a),7.1,1.3); pair(6.2,5.6,-3,lambda x,y,a:fin(x,y,a),7.0,4.1)
    bag(0,-3.0,-1.5,B0+2.75,False,12.4)
else:
    {'f1':lambda:fin(0,-1.5,-58),'t1':lambda:tart(0,-1.6,0),'f2':lambda:(fin(-3.75,-1.5,-52),fin(3.75,-1.5,-52,'d_f2.png')),'ft':lambda:(tart(-4.25,-1.6,0),fin(4.4,-1.5,-52)),'t2':lambda:(tart(-4.25,-1.6,0),tart(4.2,-1.6,0,'d_t2.png'))}[kind]()
bpy.ops.mesh.primitive_plane_add(size=400,location=(0,0,-D-.15)); g=bpy.context.object; m,N,L,b=mat('bg',(.0137,.0185,.0110),.9,spec=.1); g.data.materials.append(m)
def area(loc,size,pw,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=pw; l.color=col; o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,4,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-34,30,46),26,26000,(1,.975,.94)); area((36,-10,50),40,8500,(.95,.975,1))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.32
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); cam.lens=80; cam.sensor_width=36; tgt=Vector((0,5.5,-1.5)); co.location=Vector((0,-14,66)); co.rotation_euler=(tgt-co.location).to_track_quat('-Z','Y').to_euler(); S.camera=co
if kind=='bag': cam.lens=88; co.rotation_euler=(Vector((0,3.0,-3))-co.location).to_track_quat('-Z','Y').to_euler()
S.render.engine='CYCLES'; S.cycles.samples=spp; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.diffuse_bounces=3; S.cycles.glossy_bounces=2; S.cycles.device='CPU'; S.render.resolution_x=S.render.resolution_y=res; S.view_settings.view_transform='Standard'; S.view_settings.look='None'; S.render.filepath=outp; S.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True)
