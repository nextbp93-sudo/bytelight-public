from pathlib import Path
import shutil
root=Path(__file__).parent
for file in ('west.gd','west.gdshader'):
    shutil.copy(root/file,'cottage/'+file)
p=Path('cottage/main.gd')
s=p.read_text()
assert 'west.gd' not in s
p.write_text(s.replace('    var floor_mesh=PlaneMesh.new()', '''    var west=load("res://west.gd").new()
    land.add_child(west)
    west.build(world)
    leaves.append_array(west.paints)
    var floor_mesh=PlaneMesh.new()'''))
