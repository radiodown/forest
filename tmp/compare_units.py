from PIL import Image
out=Image.new('RGB',(1200,9*162))
for i,key in enumerate('63 74 84C 99 113 152-P 171-P 192-P 197-P'.split()):
 for j,name in enumerate(['overview','basic','living']):
    im=Image.open('output/'+key+'/'+key+'-'+name+'.png')
    out.paste(im.crop((350,98,1536,908)).resize((398,162)),(j*400,i*162))
out.save('tmp/verify.png')
