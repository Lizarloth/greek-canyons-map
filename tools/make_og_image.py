import json,sys
from PIL import Image,ImageDraw,ImageFont
fc=json.load(open(sys.argv[1]))
W,H=1200,630
im=Image.new("RGB",(W,H),"#12343b");d=ImageDraw.Draw(im)
HEX={1:"#2e9e5b",2:"#8bbf3c",3:"#f0b429",4:"#e8702a",5:"#c62f3a"}
# map area right side: lon 19.5-28.5, lat 34.5-41.8
x0,x1,y0,y1=560,1160,40,590
def P(lat,lon): return (x0+(lon-19.5)/(28.5-19.5)*(x1-x0), y0+(41.8-lat)/(41.8-34.5)*(y1-y0))
for f in fc["features"]:
    lon,lat=f["geometry"]["coordinates"];v=f["properties"]["vertical"]
    x,y=P(lat,lon);r=11
    d.ellipse([x-r,y-r,x+r,y+r],fill=HEX.get(v,"#7a8a90"),outline="white",width=3)
fb=sys.argv[3]; fr=sys.argv[4]
d.text((60,170),"Φαράγγια",font=ImageFont.truetype(fb,84),fill="white")
d.text((60,265),"Ελλάδας",font=ImageFont.truetype(fb,84),fill="white")
d.text((60,385),"Διαδραστικός χάρτης canyoning",font=ImageFont.truetype(fr,34),fill="#cfe3e6")
d.text((60,435),"δυσκολία · ραπέλ · χρόνοι · πάρκινγκ",font=ImageFont.truetype(fr,28),fill="#9fc3c8")
im.save(sys.argv[2])
