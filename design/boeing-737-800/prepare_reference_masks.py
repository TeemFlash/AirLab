from PIL import Image,ImageFilter,ImageDraw
from pathlib import Path
import numpy as np,json
p=Path(__file__).resolve().parent;a=Image.open(p/'sources/boeing-blue.png').getchannel('A');views={'top':((135,140,500,460),(210,300)), 'side':((135,390,500,512),(210,480)), 'front':((152,529,469,651),(311,620))};out={}
for key,(crop,seed) in views.items():
 c=a.crop(tuple(int(x*8) for x in crop));c=c.point(lambda v:255 if v>90 else 0).filter(ImageFilter.MaxFilter(3)); filled=c.copy();ImageDraw.floodfill(filled,(0,0),128,thresh=0);v=np.array(filled);m=Image.fromarray(np.uint8(v!=128)*255).copy();seed=(int((seed[0]-crop[0])*8),int((seed[1]-crop[1])*8));ImageDraw.floodfill(m,seed,64,thresh=0);v=np.array(m);m=Image.fromarray(np.uint8(v==64)*255) if key!='front' else Image.fromarray(np.uint8(np.array(filled)!=128)*255)
 if key=='side':
  mv=np.array(m);fv=np.array(filled)!=128;mv[int((500-crop[1])*8):]=np.uint8(fv[int((500-crop[1])*8):])*255;m=Image.fromarray(mv)
 m.save(p/'sources'/f'reference-{key}-mask.png');out[key]={'crop_page_points':crop,'pixels_per_point':8,'bbox':m.getbbox()}
 print(key,out[key])
(p/'sources/reference-masks.json').write_text(json.dumps(out,indent=2))
