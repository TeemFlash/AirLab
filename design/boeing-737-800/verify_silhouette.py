"""Symmetric maximum contour distance in metres, with fixed isotropic registration."""
from pathlib import Path
from PIL import Image, ImageFilter, ImageDraw
import numpy as np,json
BASE=Path(__file__).resolve().parent
meta=json.loads((BASE/'renders/audit-cameras.json').read_text());report={}
def fill_footprint(m):
 image=Image.fromarray(np.uint8(m)*255).filter(ImageFilter.MaxFilter(3));ImageDraw.floodfill(image,(0,0),128,thresh=0);return np.array(image)!=128
def contour(m):
 eroded=np.array(Image.fromarray(np.uint8(m)*255).filter(ImageFilter.MinFilter(3)))>0
 return np.column_stack(np.nonzero(m & ~eroded)).astype(np.float64)
def distances(a,b):
 out=[];b2=(b*b).sum(axis=1)
 for start in range(0,len(a),64):
  p=a[start:start+64];ds=(p*p).sum(axis=1)[:,None]+b2[None,:]-2*p@b.T;out.extend(np.sqrt(np.maximum(0,ds.min(axis=1))))
 return np.array(out)
assert np.allclose(distances(np.array([[0.,0.],[3.,4.]]),np.array([[0.,0.]])),[0,5])
probe=np.zeros((9,9),dtype=bool);probe[3:6,3:6]=True;probe[4,4]=False
assert fill_footprint(probe)[4,4] and not fill_footprint(probe)[0,0]
for view,v in meta.items():
 ref=np.array(Image.open(BASE/'sources'/f'reference-{view}-mask.png'))>127;image=Image.open(BASE/'renders'/f'audit_{view}.png');model=fill_footprint(np.array(image.getchannel('A'))>127)
 assert model.shape==ref.shape,(view,model.shape,ref.shape)
 a=contour(model);b=contour(ref);dist=np.concatenate([distances(a,b),distances(b,a)])/v['pixels_per_metre'];limit=.01*v['reference_length_m'];report[view]={'max_distance_m':float(dist.max()),'p95_distance_m':float(np.percentile(dist,95)),'tolerance_m':limit,'max_percent_of_reference':float(100*dist.max()/v['reference_length_m']),'passed':bool(dist.max()<=limit),'camera':v['camera']}
 canvas=np.full((*ref.shape,3),245,dtype=np.uint8);canvas[ref]=[190,215,250];canvas[model]=[250,185,165];canvas[ref&model]=[218,220,224]
 # Blue = reference, orange = model; grey = shared footprint.
 canvas[tuple(b.astype(int).T)]=[20,80,220];canvas[tuple(a.astype(int).T)]=[224,65,20]
 out=Image.fromarray(canvas);out.thumbnail((1600,1400));out.save(BASE/'renders'/f'overlay_{view}.png')
 print(view,report[view],flush=True)
result={'passed':all(v['passed'] for v in report.values()),'preprocessing':'Both reference and model: 1-pixel dilation, exterior flood fill; internal hinge/glazing lines excluded from outer silhouette equally', 'metric':'symmetric Hausdorff distance between all silhouette boundary pixels, no percentile substitution','normalization':'1 percent of length (side/top) or span (front)','views':report,'reference':'Boeing D6-58325-7 C, PDF page 34; blue contour extraction, largest connected aircraft shape; drawing is not manufacturing loft'}
(BASE/'renders/silhouette-report.json').write_text(json.dumps(result,indent=2));assert result['passed'], 'Silhouette release gate FAILED: inspect overlays and correct geometry, do not mark done.'
