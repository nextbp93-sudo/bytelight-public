extends Node3D

var paints=[]
var stones={}
var sea

func paint(mesh,code):
    var obj=MeshInstance3D.new()
    obj.mesh=mesh
    if not stones.has(code):
        var m=StandardMaterial3D.new()
        m.albedo_color=Color(code)
        stones[code]=m
    obj.material_override=stones[code]
    add_child(obj)
    return obj

func tower(at,h,r,b,code):
    var tube=CylinderMesh.new()
    tube.height=h
    tube.top_radius=r
    tube.bottom_radius=b
    tube.radial_segments=16
    var obj=paint(tube,code)
    obj.position=at+Vector3.UP*h*.5
    return obj

func ridge(values, north):
    var plane=PlaneMesh.new()
    plane.size=Vector2(110,76) if north else Vector2(76,110)
    plane.subdivide_width=111 if north else 75
    plane.subdivide_depth=75 if north else 111
    var arr=plane.get_mesh_arrays()
    var verts=arr[Mesh.ARRAY_VERTEX]
    for i in verts.size():
        var p=verts[i]
        var line=roundi(((p.x if north else p.z)+55.)*112./110.)
        var column=roundi((p.z if north else p.x)+38.)
        p.y=values[line*77+column]
        if north:p.z-=93.
        else:p.x+=93.
        verts[i]=p
    arr[Mesh.ARRAY_VERTEX]=verts
    var obj=MeshInstance3D.new()
    obj.mesh=ArrayMesh.new()
    obj.mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arr)
    add_child(obj)
    obj.create_trimesh_collision()
    var material=ShaderMaterial.new()
    material.shader=load("res://west.gdshader")
    material.set_shader_parameter("region",1 if north else 2)
    obj.material_override=material
    paints.append(material)

func build(w):
    ridge(w.north,true)
    ridge(w.east,false)
    var plane=PlaneMesh.new()
    plane.size=Vector2(72,110)
    plane.subdivide_width=71
    plane.subdivide_depth=111
    var arr=plane.get_mesh_arrays()
    var verts=arr[Mesh.ARRAY_VERTEX]
    for i in verts.size():
        var p=verts[i]
        p.x-=91.
        p.y=w.west[roundi((p.z+55)*112/110)*73+roundi(p.x+127)]
        verts[i]=p
    arr[Mesh.ARRAY_VERTEX]=verts
    var ground=MeshInstance3D.new()
    ground.mesh=ArrayMesh.new()
    ground.mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arr)
    add_child(ground)
    ground.create_trimesh_collision()
    var soil=ShaderMaterial.new()
    soil.shader=load("res://west.gdshader")
    ground.material_override=soil
    paints.append(soil)
    var ocean=MeshInstance3D.new()
    ocean.mesh=PlaneMesh.new()
    ocean.mesh.size=Vector2(380,480)
    ocean.position=Vector3(-292,0,0)
    sea=ShaderMaterial.new()
    sea.shader=soil.shader
    sea.set_shader_parameter("ocean",true)
    paints.append(sea)
    ocean.material_override=sea
    add_child(ocean)
    var rng=RandomNumberGenerator.new()
    rng.seed=731
    for i in 86:
        var rock=SphereMesh.new()
        rock.radial_segments=8
        rock.rings=4
        var obj=paint(rock,["514858","726175","997e80","64586b"][i%4])
        var size=rng.randf_range(1.,5.)
        obj.scale=Vector3(size,size*.37,size*.81)
        obj.rotation.z=rng.randf_range(-.42,.42)
        obj.position=Vector3(rng.randf_range(-123.,-108.),-.16,rng.randf_range(13.,35.)*(-1 if i%2 else 1))
        obj.position.x=minf(obj.position.x,-115.-size*.5)
    var light=Vector3(-118,0,-24)
    tower(light,1.4,4.,6.,"504958")
    # Horizontal trunk centres measured near the roots, before rotation and scale.
    var roots={"OldOak":Vector3(-.035,0,.012),"Birch":Vector3(-.05,0,-.014),
        "Scots":Vector3(-.019,0,.002),"Maple":Vector3(-.005,0,.005),"Beech":Vector3(-.012,0,0),
        "Fir":Vector3(.015,0,.009),"Willow":Vector3(-.236,0,.141)}
    var models={}
    for row in w.grove:
        var key=row[0]
        if not models.has(key):
            models[key]=load("res://"+key+".glb")
        var item=models[key].instantiate()
        item.position=Vector3(row[1],row[2],row[3])
        item.rotation.y=row[5]
        item.scale=Vector3.ONE*row[4]
        if roots.has(key):
            item.position-=item.basis*roots[key]
        add_child(item)
        for part in item.find_children("*","MeshInstance3D",true,false):
            part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
            if roots.has(key):
                part.lod_bias=.24
                part.visibility_range_end=53.
            elif row[4]<2.:
                part.lod_bias=.45
                part.visibility_range_end=17.
            elif key=="Arch":
                part.visibility_range_end=65.
