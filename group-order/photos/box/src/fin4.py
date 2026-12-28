from PIL import Image
N={'f1':('box-fpl','휘낭시에1'),'t1':('box-teg','타르트1'),'f2':('box-fpl-fpl','휘낭시에2_합성'),'ft':('box-fpl-teg','휘낭시에1_타르트1'),'t2':('box-teg-teg','타르트2'),'bag':('box-bag','낱개포장')}
R='/home/claude/claude-code-project/group-order/'; P='/mnt/project-files/set-menu/'; O=[]
for k,(a,b) in N.items():
    i=Image.open(f'M_{k}.png').convert('RGB'); O.append(i); i.resize((720,720),Image.LANCZOS).save(R+f'app/public/img/{a}.webp',quality=82,method=6); i.save(R+f'photos/box/{a}.webp',quality=92,method=6); i.save(P+f'포장사진/{b}.jpg',quality=94)
W=Image.new('RGB',(1940,1290),'white')
for n,o in enumerate(O): W.paste(o.resize((640,640),Image.LANCZOS),(n%3*650,n//3*650))
W.save(P+'포장사진_실제사진.png')
