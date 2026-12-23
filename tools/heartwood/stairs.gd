
# Foot targets in cottage metres, independent of the shared navigation ramp.
# The stair nosings are 275 mm deep, on 260 mm centres. Each foot bears
# weight for one tread, then clears two risers to take the lead again.
func treads(sk:Skeleton3D,person,i,silk):
    var pos=person.position
    if absf(pos.x)>.51 or pos.z>2.59 or pos.z< -3.22:return
    var s=(1.90-pos.z)/.26
    if absf(pos.y-clampf(s,0.,17.)*3./17.)>.12:return
    var w=smoothstep(-2.6,-1.07,s)*(1.-smoothstep(17.35,19.65,s))
    if w<=0.:return
    var forward=person.basis.z.normalized()
    # The long, level walking clip lowers the pelvis for a much longer stride.
    # Replace that drop with a small, tread-synchronised weight transfer.
    var root=sk.find_bone("hips")
    var stand=sk.get_bone_rest(root).origin
    var wave=sin((s-.08)*PI)
    var shift=Vector3(.012*wave,-.004-.011*wave*wave,0.)/sk.global_basis.y.length()
    sk.set_bone_pose_position(root,sk.get_bone_pose_position(root).lerp(stand+shift,w))
    for side in 2:
        var suffix=("L" if side==0 else "R")
        if not silk:suffix="."+suffix
        var thigh=sk.find_bone("thigh"+suffix)
        var shin=sk.find_bone("shin"+suffix)
        var foot=sk.find_bone("foot"+suffix)
        var hip=sk.to_global(sk.get_bone_global_pose(thigh).origin)
        var knee=sk.to_global(sk.get_bone_global_pose(shin).origin)
        var ankle=sk.to_global(sk.get_bone_global_pose(foot).origin)
        var a=hip.distance_to(knee)
        var b=knee.distance_to(ankle)
        var rest=sk.get_bone_global_rest(foot)
        var base=sk.to_global(rest.origin)-pos
        var phase_on_step=fposmod(s-.05-side,2.)
        var n=roundf(s-.05-phase_on_step)+1.
        var t=maxf(phase_on_step-1.,0.)
        var stride_z=smoothstep(.28,.92,t)
        var h0=clampf(n,0.,17.)
        var h1=clampf(n+1.,0.,17.)
        var h2=clampf(n+2.,0.,17.)
        var level=h0+(h1-h0)*smoothstep(0.,.30,t)+(h2-h1)*smoothstep(.30,.59,t)
        var dest=pos+base
        dest.y=base.y+level*3./17.+.009+.022*sin(t*PI)
        # Offset from the higher riser by the toe (up) or heel (down).
        var mid=.026 if i else .011
        dest.z=1.90-.26*(n+2.*stride_z)+.163+forward.z*(base.dot(forward)-mid)+clampf(base.z-forward.z*base.dot(forward),-.005,.065)
        # Settle the free foot next to the planted one on a pause.
        if t>0. and drive[i]<1.:
            var settle=1.-drive[i]
            dest.z=lerpf(dest.z,dest.z+.26*(2.*stride_z-1.),smoothstep(0.,.72,settle))
            var same=base.y+h1*3./17.+.009
            dest.y=lerpf(dest.y,same,smoothstep(.7,1.,settle) if dest.y>same else smoothstep(0.,.12,settle))
        if w<1.:
            dest=ankle.lerp(dest,w)
            dest.y=maxf(dest.y,pos.y+base.y+.055*sin(PI*w)+.016*smoothstep(0.,.1,w)*(1.-w))
        var reach=dest-hip
        var d=clampf(reach.length(),absf(a-b)+.001,a+b-.009)
        var along=(a*a+d*d-b*b)/(2.*d)
        var unit=reach.normalized()
        var pole=forward.slide(unit).normalized()
        var bend=hip+unit*along+pole*sqrt(maxf(0.,a*a-along*along))
        var end=hip+unit*d
        for id in [thigh,shin,foot]:
            var basis=sk.get_bone_global_rest(id).basis.orthonormalized()
            if id!=foot:
                var child=shin if id==thigh else foot
                var from=sk.get_bone_global_rest(child).origin-sk.get_bone_global_rest(id).origin
                var to=sk.global_basis.inverse()*(bend-hip if id==thigh else end-bend)
                basis=Basis(Quaternion(from.normalized(),to.normalized()))*basis
            var parent=sk.get_bone_global_pose(sk.get_bone_parent(id)).basis.orthonormalized()
            var q=(parent.inverse()*basis).get_rotation_quaternion()
            sk.set_bone_pose_rotation(id,sk.get_bone_pose_rotation(id).slerp(q,smoothstep(0.,.014,w) if id!=foot else (w if silk else sqrt(w))))
