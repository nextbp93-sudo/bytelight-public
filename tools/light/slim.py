import bpy,os
base='/opt/bytelight/data/elsewhere-studies/'
for name,goal in {'Daisy':1500,'Lace':1400,'Lav':1300,'Lupine':1400,'Foxglove':1500,'Fern':1500,'Caps':900,'Rock':900}.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=base+'pace37/cottage/'+name+'.glb')
    obs=[o for o in bpy.data.objects if o.type=='MESH']
    n=sum(len(p.vertices)-2 for o in obs for p in o.data.polygons)
    for o in obs:
        bpy.context.view_layer.objects.active=o
        # weld UV-split duplicates so the collapse does not tear petals apart
        w=o.modifiers.new('w','WELD'); w.merge_threshold=1e-5
        d=o.modifiers.new('d','DECIMATE'); d.ratio=goal/n
        bpy.ops.object.modifier_apply(modifier='w'); bpy.ops.object.modifier_apply(modifier='d')
    m=sum(len(p.vertices)-2 for o in obs for p in o.data.polygons)
    bpy.ops.export_scene.gltf(filepath=base+'light39/cottage/'+name+'.glb',export_format='GLB',export_image_format='AUTO')
    print('SLIM',name,n,m,len(obs))
