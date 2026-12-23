extends SceneTree
func _initialize():call_deferred("run")
func run():
    var g=load("res://main.tscn").instantiate()
    root.add_child(g)
    var fail=false
    for i in 2:
        var p=g.people[i]
        for silk in [false,true]:
            var sk=g.bedroom.rigs[i] if silk else g.hand_rigs[i]
            var m=sk.find_children("*","MeshInstance3D",true,false)[0]
            var a=m.mesh.surface_get_arrays(0)
            var skin=m.skin
            var ids=[]
            for j in a[0].size():
                if a[0][j].y<.046:ids.append(j)
            var bones=[]
            for k in skin.get_bind_count():
                var id=skin.get_bind_bone(k)
                if id<0:id=sk.find_bone(skin.get_bind_name(k))
                bones.append(id)
            for up in [true,false]:
                var worst=0.
                var at=0.
                var hover=0.
                var under=0
                for j in range(-20,191):
                    var s=(j if up else 170-j)*.1
                    p.position=Vector3(0,clampf(s,0,17)*3./17.,1.9-.26*s)
                    p.rotation=Vector3(0,PI if up else 0.,0)
                    g.stride(i,.026,1./30.)
                    if silk:g.bedroom.wear(i,p,g.hand_rigs[i])
                    if g.has_method("treads"):g.treads(sk,p,i,silk)
                    var transforms=[]
                    for k in bones.size():
                        transforms.append(sk.global_transform*sk.get_bone_global_pose(bones[k])*skin.get_bind_pose(k))
                    var low=10.
                    for id in ids:
                        var pt=Vector3.ZERO
                        for l in 4:
                            var h=id*4+l
                            pt+=(transforms[a[Mesh.ARRAY_BONES][h]]*a[0][id])*a[Mesh.ARRAY_WEIGHTS][h]
                        var gap=pt.y-clampf(ceil((1.9075-pt.z)/.26),0,17)*3./17.
                        low=minf(low,gap)
                    if low<worst:worst=low;at=s
                    if low<-.018:under+=1
                    hover=maxf(hover,low)
                print("check ",i," silk ",silk," up ",up," soles ",ids.size()," worst ",worst," at ",at," under ",under," hover ",hover)
                if under or ids.is_empty() or hover>.09:fail=true
    quit(1 if fail else 0)
