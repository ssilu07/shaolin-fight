import sys; from PIL import Image
n=int(sys.argv[1]); c=int(sys.argv[2]); I=[Image.open(f'tools/characters/_v{i}.png').convert('RGB') for i in range(n)]; w,h=I[0].size; s=Image.new('RGB',(c*w,-(-n//c)*h))
for i,m in enumerate(I): s.paste(m,(i%c*w,i//c*h))
s.save('tools/characters/_sheet.png')
