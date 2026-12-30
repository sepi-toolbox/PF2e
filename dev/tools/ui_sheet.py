# 그림 여러 장을 한 장으로 모은다: python3 tools/ui_sheet.py <나올 그림> <한 줄 장수> <한 장 폭> <그림...>
import sys;from PIL import Image,ImageDraw
out,cols,wd=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);fs=sys.argv[4:]
ims=[]
for f in fs:
    i=Image.open(f).convert('RGB');i=i.resize((wd,int(i.height*wd/i.width)));ims.append(i)
h=max(i.height for i in ims)+6;r=(len(ims)+cols-1)//cols
s=Image.new('RGB',(cols*(wd+6),r*h),'white')
for n,i in enumerate(ims):s.paste(i,((n%cols)*(wd+6),(n//cols)*h))
s.save(out)
