extends SceneTree
func _initialize(): call_deferred("run")
func run():
    var g=load("res://main.tscn").instantiate()
    root.add_child(g)
    var failed=false
    for i in 2:
        for silk in [false,true]:
            var sk=g.bedroom.rigs[i] if silk else g.hand_rigs[i]
            var p=g.people[i]
            var suf="L" if silk else ".L"
            var hi=sk.find_bone("thigh"+suf)
            var ki=sk.find_bone("shin"+suf)
            var fi=sk.find_bone("foot"+suf)
            var deepest=0.
            var straightest=180.
            var spread=0.
            var prev=null
            var peak=0.
            var sum=0.
            for j in 101:
                var s=11.-j*.02
                p.position=Vector3(0,s*3./17.,1.9-.26*s)
                p.rotation=Vector3.ZERO
                g.drive[i]=1.
                g.stride(i,.0052,1./150.)
                if silk:g.bedroom.wear(i,p,g.hand_rigs[i])
                g.treads(sk,p,i,silk)
                var h=sk.to_global(sk.get_bone_global_pose(hi).origin)
                var k=sk.to_global(sk.get_bone_global_pose(ki).origin)
                var f=sk.to_global(sk.get_bone_global_pose(fi).origin)
                var flex=rad_to_deg((k-h).angle_to(f-k))
                sum+=flex
                if prev!=null:peak=maxf(peak,absf(flex-prev))
                prev=flex
                spread=maxf(spread,absf(k.x))
                deepest=maxf(deepest,flex)
                straightest=minf(straightest,flex)
            print(i," silk ",silk," knee degrees ",straightest," to ",deepest," mean ",sum/101.," peak ",peak," width ",spread*2)
            if straightest>35. or deepest>112. or sum/101.>70.:failed=true
    quit(1 if failed else 0)
