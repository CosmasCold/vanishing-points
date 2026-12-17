from PIL import Image
import os

base='assets/textures/pbr'

def bake(folder, al_name, ao_name, out_name, tint=None):
    al=Image.open(os.path.join(base,folder,al_name)).convert('RGB')
    ao=Image.open(os.path.join(base,folder,ao_name)).convert('L').resize(al.size)
    px_al=al.load(); px_ao=ao.load()
    out=Image.new('RGB',al.size)
    px_out=out.load()
    for y in range(al.size[1]):
        for x in range(al.size[0]):
            r,g,b=px_al[x,y]
            a=px_ao[x,y]/255.0
            # AO multiply, keep a floor so not too dark
            a=max(0.55, a)
            r=int(r*a); g=int(g*a); b=int(b*a)
            if tint:
                r=int(r*tint[0]); g=int(g*tint[1]); b=int(b*tint[2])
            px_out[x,y]=(min(255,r),min(255,g),min(255,b))
    out.save(os.path.join(base,folder,out_name))
    print('saved', folder, out_name)

# Flaking albedo tint to olive/slate enamel
bake('flaking-painted-metal-bl',
     'flaking-painted-metal_albedo.png',
     'flaking-painted-metal_ao.png',
     'flaking-painted-metal_albedo_ao.png',
     tint=(0.75,0.8,0.7))

# Brass
bake('dull-brass-bl',
     'dull-brass_albedo.png',
     'dull-brass_ao.png',
     'dull-brass_albedo_ao.png',
     tint=None)
print('done')
