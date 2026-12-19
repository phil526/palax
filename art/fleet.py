"""Build the editable fleet and both web detail levels with Blender 4.3.
Run blender -b --factory-startup -P art/fleet.py from the repository root.
The source meshes use Blender Z-up, noses towards -Y. Coordinates in the
loft tables below are game coordinates (nose +Z, up +Y).
"""
import bpy, bmesh, struct
from math import pi, sin, cos
from pathlib import Path

root = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.world = bpy.data.worlds.new('Workshop')
scene.world.color = (.2,.25,.34)
scene.view_settings.view_transform = 'AgX'
palette = [
 ('Carbon',0x141c29), ('Titanium',0x495366), ('Brushed alloy',0xabb9c6),
 ('Oxide',0x872321), ('Vermilion',0xe54025), ('Saffron',0xffa429),
 ('Ivory',0xffeed0), ('Glass',0x194555), ('Intake',0x060d19),
 ('Ignition',0xff5026), ('Ion',0x45eeff), ('Flare',0xffdf74),
 ('Copper',0xb76737), ('Blue steel',0x283243)]
dark,steel,silver,rust,red,gold,white,glass,black,fire,ion,flare,copper,iron=range(len(palette))
mats=[]
for i,(name,rgb) in enumerate(palette):
    m=bpy.data.materials.new(name)
    c=tuple(((rgb>>j & 255)/255)**2.2 for j in (16,8,0))+(1,)
    m.diffuse_color=c
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=c
    p.inputs['Roughness'].default_value=.105 if i==glass else .32
    p.inputs['Metallic'].default_value=.75 if i in (steel,silver,copper,iron,dark) else .26
    if i in (fire,ion,flare):
        p.inputs['Emission Color'].default_value=c
        p.inputs['Emission Strength'].default_value=4
    mats.append(m)

def start(name):
    global group
    group=bpy.data.collections.new(name)
    scene.collection.children.link(group)

def sp(v,e):
    return abs(v)**e*(-1 if v<0 else 1)

def surface(label,col,rings,loss=0,sub=False,closed=False):
    # Each component is a sealed mesh, so a panel can come off without splitting a hull.
    n=len(rings[0])
    vertices=[(x,-z,y) for ring in rings for x,y,z in ring]
    end=len(vertices)-n
    faces=[]
    for k in range(0,end+(n if closed else 0),n):
        q=(k+n)%len(vertices)
        for j in range(n):
            l=(j+1)%n
            faces.append((k+j,k+l,q+l,q+j))
    if not closed:
        faces.extend((tuple(range(n)),tuple(range(end,end+n))))
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata(vertices,[],faces)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mats[col])
    for p in mesh.polygons: p.use_smooth=True
    ob=bpy.data.objects.new(label,mesh)
    group.objects.link(ob)
    ob['finish']=col
    ob['breakaway']=loss
    if sub and not far:
        mod=ob.modifiers.new('Curvature','SUBSURF')
        mod.levels=mod.render_levels=1

def loft(col,rows,axis=2,loss=0,n=10,exp=.78,sub=False,label='Fairing'):
    # Axial position, cross-section centre, and its two radii.
    n=6 if far else n
    rings=[]
    for a,b,c,r,h in rows:
        ring=[]
        for i in range(n):
            t=(i+.5)*2*pi/n
            v=[b+sp(cos(t),exp)*r,c+sp(sin(t),exp)*h]
            v.insert(axis,a)
            ring.append(v)
        rings.append(ring)
    surface(label,col,rings,loss,sub)

def ovoid(col,x,y,z,w,h,l,loss=0,label='Cowl'):
    loft(col,[(z+l*sin(a),x,y,w*cos(a),h*cos(a)) for a in ([-1.45,-.68,.25,1.42] if far else [-1.49,-1.08,-.54,0,.54,1.08,1.49])],2,loss,12,.87,False,label)

def cylinder(col,x,y,z,r,l,loss=0,vertical=False,end=1,label='Collar'):
    if vertical: y,z=z,y
    bands=[(-1,.91),(-.8,1),(.8,end),(1,.91*end)] if not far else [(-1,1),(1,end)]
    loft(col,[(z+a*l*.5,x,y,r*k,r*k) for a,k in bands],1 if vertical else 2,loss,14,1,False,label)

def hoop(col,x,y,z,r,t,loss=0,vertical=False):
    if far:
        cylinder(col,x,y,z,r,t*2,loss,vertical)
        return
    rings=[]
    for i in range(20):
        a=i*pi/10
        ring=[]
        for j in range(6):
            b=j*pi/3; k=r+t*cos(b)
            u=k*sin(a);v=t*sin(b)
            ring.append((x+k*cos(a),y+(v if vertical else u),z+(u if vertical else v)))
        rings.append(ring)
    surface('Retaining ring',col,rings,loss,False,True)

def turbine(x,y,z,r,paint,light,loss=0):
    # z is the exhaust face. The opposite end carries a recessed intake.
    loft(paint,[(z+a*r,x,y,r*b,r*b) for a,b in [(0,.76),(.55,1.),(1.3,1.1),(3.2,1.05),(4.1,.88),(4.22,.79)]],2,loss,14,.88,True,'Engine jacket')
    for a,b,c,d in [(.18,.97,.75,iron),(-.22,.83,.28,silver),(-.4,.75,.24,black),(-.55,.61,.18,light),(4.13,.89,.25,steel),(4.27,.76,.12,black)]:
        if far and d in (steel,silver): continue
        cylinder(d,x,y,z+a*r,b*r,c*r,loss)
    if far:return
    hoop(light,x,y,z+4.33*r,.64*r,.048*r,loss)
    hoop(dark,x,y,z+2.9*r,1.05*r,.045*r,loss)
    hoop(copper,x,y,z+1.22*r,1.065*r,.052*r,loss)
    for j in range(9):
        a=j*2*pi/9
        loft(steel,[(z+q*r,x+.4*r*cos(a),y+.4*r*sin(a),.085*r,.085*r) for q in (4.31,4.398)],2,loss,5,1,label='Compressor vane')
    cylinder(silver,x,y,z+4.43*r,.23*r,.31*r,loss,end=.3,label='Intake cone')
    ovoid(flare,x,y,z-.68*r,.38*r,.38*r,.28*r,loss,'Burner')

def cannon(x,y,z,r,loss):
    for col,offset,length,radius in [(steel,-3.6,5,1.23),(black,-1.9,2.4,.9),(silver,-.77,.3,1.04),(dark,-.34,.7,1),(fire,.03,.12,.63)]:
        if far and col in (silver,black):continue
        cylinder(col,x,y,z+offset*r,r*radius,length*r,loss,label='Pulse cannon')

def wing(s,rows,paint,loss=0,label='Airfoil'):
    loft(paint,[(s*x,y,z,h,w) for x,y,z,h,w in rows],0,loss,8,.86,True,label)

def fin(s,x,y,z,h,col,loss):
    loft(col,[(y+h*a,s*(x+h*a*.32),z-a*h*.65,h*k,h*w) for a,k,w in [(0,.14,.72),(.18,.115,.72),(.92,.064,.32),(1,.04,.28)]],1,loss,8,.65,True,'Vertical stabilizer')
    if not far:ovoid(white,s*(x+h*.24),y+.75*h,z-.5*h,.087*h,.061*h,.40*h,loss,'Squadron stripe')

def canopy(z,r=1):
    for col,y,w,h,l in [(black,1.08,1.39,.94,3.2),(glass,1.33,1.23,.84,2.72)]:
        ovoid(col,0,y*r,z,w*r,h*r,l*r,label='Flight deck')
    if not far:
        ovoid(ion,0,1.85*r,z+.86*r,.77*r,.23*r,.68*r,label='HUD')
        ovoid(silver,0,1.82*r,z-1.1*r,1.1*r,.24*r,.15*r,label='Canopy frame')

def jets():
    for razor in [False,True]:
        start('razorwing' if razor else 'sandsting')
        paint=iron if razor else gold
        accent=red if razor else rust
        light=fire if razor else ion
        loft(paint,[(a,0,b,r,h) for a,b,r,h in [(-6,.12,.98,.95),(-4,0,1.54,1.41),(-1,0,2.05,1.53),(2,0,1.86,1.42),(5,-.14,1.18,.89),(8,-.3,.73,.54),(10,-.37,.14,.13)]],sub=True,label='Monocoque')
        canopy(1.72)
        loft(accent,[(6,0,-.21,1.03,.78),(7,0,-.28,.9,.64),(10.6,0,-.37,.08,.07)],label='Radome')
        if not razor:
            turbine(0,0,-6.86,1.57,steel,ion)
            fin(0,0,.88,-3.5,4.7,red,0)
        for s in (-1,1):
            loss=1 if s>0 else 2
            if razor:
                rows=[(.45,0,.3,.91,4.2),(3,.35,1.23,.88,4.24),(6,.7,1.48,.49,3.1),(8,.45,.94,.38,2.81),(10,-.34,-1,.24,2.25),(10.5,-1.45,-4.54,.15,.93),(10.33,-1.9,-6.65,.04,.12)]
                wing(s,rows,iron,loss)
                wing(s,[(x,y+h*.29,z+w*.63,h*.79,w*.48) for x,y,z,h,w in rows],red,loss,'Crimson leading edge')
                wing(s,[(2,.22,2,.68,3.3),(3.3,.52,4,.52,3.1),(3.8,.34,8.1,.08,.25)],silver,loss)
                turbine(s*1.83,.12,-5.96,1.07,red,fire)
                fin(s,2,.43,-4.5,2.75,red,loss)
                cannon(s*5.2,-.13,5.67,.47,loss)
                ovoid(fire,s*7.25,.64,3.81,.33,.19,.3,loss)
            else:
                rows=[(.5,-.07,-.36,1,4.2),(3,-.26,-.45,.72,3.8),(5,-.17,-1,.51,3.32),(8,.23,-2.35,.37,2.44),(10,.8,-3.95,.24,1.36),(11,1.39,-4.81,.095,.53)]
                wing(s,rows,accent,loss)
                wing(s,[(x,y+h*.39,z+w*.16,h*.9,w*.84) for x,y,z,h,w in rows[:-1]],gold,loss,'Swept shell')
                turbine(s*3,.07,-3.22,.94,rust,light,loss)
                cannon(s*6.17,-.63,3.9,.49,loss)
                ovoid(white,s*6.16,.04,-.47,.69,.67,2.69,loss)
                ovoid(light,s*10.28,1,-3.71,.28,.23,.59,loss)
                if not far:
                    for x in [7.6,8.12]:
                        wing(s,[(x,.30,-2.38,.48,2.47),(x+.32,.38,-2.6,.45,2.41)],white,loss,'Flight stripes')
            ovoid(white if razor else silver,s*1.48,.08,2.09,.57,.71,2.55,label='Cheek armor')
            ovoid(light,s*1.42,.12,4.43,.36,.26,.48,label='Running light')
            if not far:
                for j in range(4):
                    ovoid(dark,s*1.26,1.05,-.6-j*.58,.37,.14,.14,label='Heat vent')

def sentries():
    for name in ['drone','shielder','phase','scythe','spore','thorn']:
        start(name)
        shield=name in ('shielder','spore')
        blade=name in ('scythe','thorn')
        ghost=name=='phase'
        light=ion if shield or ghost else fire
        paint=white if shield else steel if ghost else red
        ovoid(iron,0,0,0,3,2.52,3.3,label='Optic housing')
        ovoid(paint,0,.85,-.3,3.13,2.11,3.1,label='Carapace')
        cylinder(black,0,0,2.73,2.16,1.5)
        cylinder(light,0,0,3.52,1.63,.2,label='Iris')
        if not far:
            hoop(silver,0,0,3.45,1.94,.14)
            cylinder(iron,0,0,3.68,1.38,.25)
            ovoid(light,0,0,3.85,1.04,1.04,.48,label='Sensor')
            ovoid(flare,0,0,4.27,.56,.56,.16,label='Pupil')
        cylinder(light,0,0,-3,1.46,.91)
        for s in [-1,1]:
            loss=1 if s>0 else 2
            if shield:
                # Crescent field projectors, open at the top and bottom.
                for a in [-1,1]:
                    rows=[(1,0,-1,1.05,1.5),(5.72,0,-.5,1.43,2.6),(6,1.72*a,0,1.03,1.9),(4.67,4*a,1,.62,1.16),(1.7,5.5*a,1.33,.12,.21)]
                    wing(s,rows,paint,loss)
                    wing(s,[(x,y,z+w*.9,h*.38,w*.29) for x,y,z,h,w in rows],light,loss)
                ovoid(glass,s*5.74,0,1.1,1.21,1.55,1.5,loss)
                if name=='spore': fin(s,3,1,-2.5,5.8,gold,loss)
            elif blade:
                rows=[(1,.17,0,1.41,3.43),(6,.15,-1.52,1.27,3.6),(10,.2,-.37,.93,3),(11,.62,3.79,.52,1.7),(7,1.49,9.4,.12,.21)]
                wing(s,rows,paint,loss)
                wing(s,[(x-.3,y+.2,z+w*.76,h*.74,w*.4) for x,y,z,h,w in rows],light,loss)
                turbine(s*3.1,0,-5.3,1.3,steel,light,loss)
                if name=='thorn':fin(s,6,.41,-2,4.24,gold,loss)
            else:
                wing(s,[(1,.2,0,1.3,2.1),(4,.39,0,.72,1.8),(7.6,1.6,-1.4,.26,.31)],steel,loss)
                turbine(s*4.46,.26,-3.25,1.32,paint,light,loss)
                cannon(s*4.5,-1.2,4.55,.49,loss)
                fin(s,4.6,.94,-1.65,3.21 if ghost else 1.78,paint,loss)
                if ghost: wing(s,[(2,0,0,.64,2.2),(6,-1,-1,.4,2),(9,-4,-6,.15,.31)],white,loss)

def heavy():
    start('gunship')
    loft(iron,[(z,0,0,r,h) for z,r,h in [(-15,3.2,2.42),(-10,6,4),(1,7,5),(11,5.9,4.6),(17,3.43,2.8),(18,2.1,1.26)]],exp=.54,sub=True,label='Carrier spine')
    ovoid(red,0,2.58,1,5.72,3.04,12)
    ovoid(glass,0,3.78,10.6,4,2.2,4.6)
    ovoid(fire,0,3.62,14,3.3,.72,1.34)
    turbine(0,0,-16.9,3.65,rust,fire)
    for s in [-1,1]:
        loss=1 if s==1 else 2
        wing(s,[(1,0,0,3.83,11),(13,.4,-1,2.58,8),(21,1.8,-5,.92,4),(23,3,-8,.2,1.2)],red,loss)
        turbine(s*13,.62,-11.2,3.9,iron,fire,loss)
        fin(s,9,2,-8.23,6.9,red,loss)
        ovoid(steel,s*6.47,0,4.3,3.25,3.87,9.6)
        cannon(s*6.61,-.28,18.8,2.23,loss)
        cannon(s*18,1,4.45,1.31,loss)
        if not far:
            for j in range(6):
                ovoid(white if j==2 else rust,s*6.5,2.39,5.6-2.52*j,2.85,1.82,1.2,loss)
            for j in range(3):
                ovoid(flare,s*(2+j*.82),1.33,15.84,.3,.76,.32)
    start('skiff')
    ovoid(steel,0,0,-1,8.36,2.73,8.82)
    ovoid(red,0,.79,-1,7.82,2.37,8.66)
    canopy(2.47,1.97)
    for s in [-1,1]:
        loss=1 if s==1 else 2
        loft(gold,[(z,s*x,y,h,h*.77) for z,x,y,h in [(-9,8,.18,1.7),(-4,9,0,2.6),(3,9,0,2.4),(9,7,2,1.11),(12,5,3,.12)]],loss=loss,sub=True,label='Skid')
        cannon(s*5.42,2.3,8.8,.98,loss)
        for z in [-4,3]:
            cylinder(iron,s*8,-1.11,z,2.82,2.71,loss,True)
            cylinder(ion,s*8,-2.55,z,2.21,.43,loss,True)
            hoop(silver,s*8,.23,z,2.61,.23,loss,True)
    start('foot')
    for y,r,h,c in [(1,6.8,3,iron),(3.06,5.4,2.04,red),(4.51,4.7,1.29,steel),(5.18,4.39,.41,fire)]:
        cylinder(c,0,y,0,r,h,vertical=True,end=.86)
    start('turret')
    ovoid(iron,0,1,0,5.13,4.4,4.74)
    ovoid(red,0,2.85,0,5.21,3.15,4.69)
    ovoid(black,0,2,3.5,3.5,1.32,1.39)
    ovoid(fire,0,2.1,4.36,3.09,.57,.72)
    for s in [-1,1]:
        loss=1 if s==1 else 2
        ovoid(gold,5*s,.89,.7,2.29,2.6,4.18,loss)
        cannon(5*s,.96,10.18,1.26,loss)
    start('crest')
    for s in [-1,1]:
        wing(s,[(0,0,0,.19,.48),(.96,0,-.1,.19,.44),(3.47,1.64,-1.07,.06,.11)],flare)
        wing(s,[(0,.79,0,.16,.32),(1,.91,-.12,.13,.32),(2.42,1.84,-.78,.05,.09)],gold)

def export():
    bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get()
    for coll in list(scene.collection.children):
        vertices=[];indices=[]
        for ob in coll.objects:
            mesh=ob.evaluated_get(deps).data
            mesh.calc_loop_triangles()
            base=len(vertices)
            for v in mesh.vertices:
                x,z,y=v.co
                i,k,j=v.normal
                vertices.append(struct.pack('<hhhbbbBB',round(x*1024),round(y*1024),round(-z*1024),
                    round(i*127),round(j*127),round(-k*127),ob['finish'],ob['breakaway']))
            for face in mesh.loop_triangles:indices.extend(base+i for i in face.vertices)
        name=coll.name+('_lod' if far else '')
        print(name,len(vertices),len(indices)//3)
        buf.extend(struct.pack('<16sHI',name.encode(),len(vertices),len(indices)))
        buf.extend(b''.join(vertices))
        buf.extend(struct.pack('<%dH'%len(indices),*indices))

buf=bytearray()
for far in [True,False]:
    jets()
    sentries()
    heavy()
    export()
    if far:
        for ob in list(bpy.data.objects):bpy.data.objects.remove(ob,do_unlink=True)
        for collection in list(bpy.data.collections):bpy.data.collections.remove(collection)
        for mesh in list(bpy.data.meshes):bpy.data.meshes.remove(mesh)
(root.parent/'src/entities/fleet.bin').write_bytes(buf)
for i,coll in enumerate(scene.collection.children):
    for ob in coll.objects:
        ob.location=((i%4-1.5)*51,(i//4-1)*44,0)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_distance=134
            view.shading.color_type='MATERIAL'
            view.shading.show_cavity=True
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Jackal-Fleet.blend'),compress=True)
