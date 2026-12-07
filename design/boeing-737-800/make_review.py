"""Build eight model/reference comparison panels from saved orthographic renders."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFont,ImageStat
import json,html
B=Path(__file__).resolve().parent
photo=Image.open(B/'sources/737-800-gear-Peter-Haas.jpg').convert('RGB')
blue=Image.open(B/'sources/boeing-blue.png').convert('RGBA');white=Image.new('RGBA',blue.size,'white');white.alpha_composite(blue);blue=white.convert('RGB')
def blue_crop(box):return blue.crop(tuple(int(v*8) for v in box))
def photo_crop(box):return photo.crop(tuple(int(v*photo.width/1100) for v in box))
refs={
 'nose_cockpit':(blue_crop((137,468,176,501)),'Boeing D6-58325-7 C, PDF 34: cockpit outline'),
 'windows_doors':(photo_crop((699,97,1098,253)),'Peter Haas, CC BY-SA 3.0: glazing and door seams'),
 'wing_controls':(photo_crop((10,5,500,338)),'Peter Haas, CC BY-SA 3.0: deployed flaps and track fairings'),
 'engine':(photo_crop((466,128,741,310)),'Peter Haas, CC BY-SA 3.0: nacelle, inlet and pylon'),
 'nose_gear':(blue_crop((165,491,184,511)),'Boeing D6-58325-7 C, PDF 34; tyre dimensions PDF 200'),
 'main_gear':(photo_crop((595,409,801,581)),'Peter Haas, CC BY-SA 3.0: main gear, open round wheel bay'),
 'tail':(blue_crop((392,390,498,487)),'Boeing D6-58325-7 C, PDF 34: fin and tail outline'),
 'wing_root':(photo_crop((477,215,845,440)),'Peter Haas, CC BY-SA 3.0: belly/wing blend and pylons')}
notes={
 'nose_cockpit':'32 nose sections; six recessed panes and frames. Pane positions reconstructed from the diagram.',
 'windows_doors':'Glazing is recessed; boarding/overwing doors have windows and handles. Count/blank positions are configuration assumptions.',
 'wing_controls':'Slats, flaps, spoilers and ailerons are separate. Photo shows deployed flaps; model neutral. It is not an angle-matched shape measurement.',
 'engine':'24 blades; hollow intake and exhaust; rounded inlet; filleted pylon. Internal engine detail is reconstructed.',
 'nose_gear':'Twin tyres, separate oleo/piston, torque links, hose, hub and well. Diagram does not specify hose routing.',
 'main_gear':'Two tyres per leg (737-800), braces, torque links, hose and circular wheel pockets. Hydraulic routing is simplified. Reference is airborne/unloaded; model uses the ground datum, so this is not a stroke comparison.',
 'tail':'Loft ends in an APU outlet; fin root follows body surface. NACA 0010 surrogate and separate controls.',
 'wing_root':'Root fairings intersect hull; pylon joins nacelle/wing. Blend sections are estimated, not factory surface data.'}
assert len(refs)==8
for name in refs:
 p=B/'renders'/('closeup_'+name+'.png')
 assert p.stat().st_mtime>=max((B/'specs.yaml').stat().st_mtime,(B/'build_aircraft.py').stat().st_mtime), 'Stale closeup: '+name
 assert sum(ImageStat.Stat(Image.open(p).convert('RGB')).stddev)>10, 'Blank closeup: '+name
rows=[];outdir=B/'renders/comparisons';outdir.mkdir(exist_ok=True)
font=ImageFont.truetype('/usr/share/fonts/TTF/DejaVuSans.ttf',20) if Path('/usr/share/fonts/TTF/DejaVuSans.ttf').exists() else ImageFont.load_default(size=20)
for name,(ref,credit) in refs.items():
 model=Image.open(B/'renders'/('closeup_'+name+'.png')).convert('RGB');canvas=Image.new('RGB',(1600,720),'white');draw=ImageDraw.Draw(canvas)
 for x,im in [(0,model),(800,ref)]:
  thumb=ImageOps.contain(im,(790,610));canvas.paste(thumb,(x+(800-thumb.width)//2,45+(610-thumb.height)//2))
 draw.text((20,10),name+' | MODEL: ORTHOGRAPHIC',fill='#183044',font=font);draw.text((820,10),'REFERENCE',fill='#183044',font=font);draw.text((20,665),credit,fill='#183044',font=font)
 canvas.save(outdir/(name+'.jpg'),quality=92);rows.append(f'<section><h2>{html.escape(name)}</h2><img src="comparisons/{name}.jpg"><p>{html.escape(notes[name])}</p><p>{html.escape(credit)}</p></section>')
report=json.loads((B/'renders/silhouette-report.json').read_text());status='PASS' if report['passed'] else 'NOT ACCEPTED'
(B/'renders/review.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>737-800 geometry review</title><style>body{max-width:1500px;margin:32px auto;padding:16px;font:17px system-ui;color:#193247;background:#edf2f5}section{background:white;border-radius:12px;padding:16px;margin:24px 0}img{width:100%;height:auto}p{line-height:1.5}</style><h1>Boeing 737-800: '+status+'</h1><p>Eight orthographic closeups. Photos are qualitative feature references; only the three calibrated drawing overlays support the numerical silhouette check.</p>'+''.join(rows)+'<p>Photo: <a href="https://commons.wikimedia.org/wiki/File:Gear_Actuation-Boeing-737-800_EL-AL_approaching_VIE-DSC_3259w.jpg">Peter Haas</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. Cropped/resized; comparison panels containing this photo are CC BY-SA 3.0. Boeing drawings retain original copyright.</p></html>')
