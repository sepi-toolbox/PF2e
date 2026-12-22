# -*- coding: utf-8 -*-
import json,re
S={}
for f in ('spells','feats','equipment','actions','conditions','heritages'):
    for x in json.load(open(f'data/store/{f}.json')): S.setdefault(x['name_en'],x['name_ko'])
SUF={'Failure':'실패','Critical Failure':'대실패','Success':'성공','Failure/Critical Failure':'실패/대실패','Self':'자신','Allies':'아군','Enemies':'적','Liege':'주군','Guard':'경비병','Guide':'길잡이','Cat':'고양잇과','Dog':'갯과','Canine':'갯과','Ape':'유인원','Bear':'곰','Bull':'황소','Deer':'사슴','Frog':'개구리','Snake':'뱀','Shark':'상어','Ankylosaurus':'안킬로사우루스','Tyrannosaurus':'티라노사우루스','Brontosaurus':'브론토사우루스','Stegosaurus':'스테고사우루스','Triceratops':'트리케라톱스','Deinonychus':'데이노니쿠스','Flytrap':'파리지옥','Arboreal':'아보리얼','Shaking Ground':'흔들리는 땅','Security':'수호','8 hours':'8시간','Resistance':'저항','Affliction, Hinder':'고통, 방해','Affliction, Help':'고통, 도움','Temp HP':'임시 HP','Temporary Hit Points':'임시 HP','Attack Roll Bonus':'명중 굴림 보너스','Circumstance Bonus':'상황 보너스','AC Bonus':'AC 보너스','Bonus':'보너스','Critical':'치명타','Good':'좋은 징조','Bad':'나쁜 징조','Cover':'엄폐','Saving Throw':'내성 굴림','Initiative':'우선권','No Flanking':'협공 불가','Critically Hit':'치명타','Kanya':'칸야','Healing':'치유','Flurry, Masterful':'연타, 달인','Precision, Masterful':'정밀, 달인','Outwit, Masterful':'기지, 달인','Flurry':'연타','Precision':'정밀','Outwit':'기지','Temporary':'일시적','Ephemeral Note':'일시적 메모','Sacred Seeds':'성스러운 씨앗','Stalwart Sacrifice':'굳건한 희생','Desecrator':'모독자','Redemption':'구원','Wit':'재담꾼','Rascal':'악동','Incredible Scout':'놀라운 척후','Cobra Envenom':'코브라의 맹독','Champion of Rovagug':'로바구그의 챔피언','Empyreal Dragon':'천상 용','Amplifying':'증폭'}
X={}
for l in '''Swarming Bites=떼로 물어뜯기
Fanatical Frenzy=광신의 광란
Engulf and Swallow Whole=집어삼키기와 통째로 삼키기
Divine Frenzy=신성한 광란
Stay Strong!=굳세게 버텨!
Hunter's Onslaught=사냥꾼의 맹공
Harmonizing Aura=조화의 오라
Aura of Corruption=타락의 오라
Aura of Disquietude=불안의 오라
Undead Mastery=언데드 지배
Apprentice's Ambition=제자의 야망
Enliven Foliage=초목 되살리기
Tooth Tug=이빨로 물고 당기기
Guard's Parry=경비병의 쳐내기
Invoke Rune=룬 불러내기
Conductive Downpour=전기가 흐르는 폭우
Mangling Rend=난도질
Invigorating Passion=활기를 주는 열정
Flesh Mutation=육체 돌연변이
Breach the Outer Rifts=외계의 균열 열기
Powder Burst=화약 폭발
Graveknight's Curse=무덤기사의 저주
Brutal Rally=잔혹한 결집
Recount Epic=서사시 읊기
Consecration Vulnerability=축성 약점
Sinful Bite=죄악의 물어뜯기
Revealing Hypothesis=진상을 드러내는 가설
Brand of the Impenitent=뉘우치지 않는 자의 낙인
Crystalline Dust Form=수정 먼지 형태
Inspirational Presence=사기를 북돋는 존재감
Air of Authority=위엄 있는 태도
Distracting Frolic=정신 사나운 장난
Temper Armament=무장 벼리기
Remember, You're Under Oath=선서했음을 잊지 마시오
Still Got It!=아직 녹슬지 않았어!
Hunter's Precision=사냥꾼의 정밀함
Steward of the Faithful=신도를 돌보는 자
Spill Secrets=비밀 털어놓기
Spear Parry=창으로 쳐내기
Swig=한 모금 들이켜기
Hurtful Critique=뼈아픈 비평
Alchemical Embalming=연금 방부 처리
Bodyguard's Defense=경호원의 방어
Beseech the Spirits=영혼에게 간청하기
Soul Lock=영혼 가두기
Verdant Aria=신록의 아리아
Exalted Retributive Strike=고양된 응보의 타격
Loathsome Bite=역겨운 물어뜯기
Debilitating Sneak Attack=쇠약의 기습 공격
On Guard=경계 태세
Will Not Falter=흔들리지 않으리
Root in Place=뿌리내리기
Competitive Taunt=경쟁심 어린 도발
Weeping Aura=눈물의 오라
Magnificent…!=훌륭해…!
Aura of Command=지휘의 오라
Phytohydra Heads=식물 히드라의 머리
Unbelievable Connection=믿기 힘든 인맥
Sylvan Wine=숲의 와인
Imbue Righteousness=정의 불어넣기
Aura of Misfortune=불운의 오라
Tail Lash=꼬리 후려치기
Tactical Command=전술 지휘
Commanding Aura=통솔의 오라
Revert Form=원래 모습으로
Fiery Rhetoric=불같은 웅변
Stab it! Stab it! Stab it!=찔러! 찔러! 찔러!
Interest is Due!=이자 낼 때야!
Infectious Aura=감염의 오라
Harness Wickedness=사악함 부리기
Under Command=지휘 아래
Keep Up With Me!=나를 따라와!
Caustic Mucus=부식성 점액
No Quarter!=자비는 없다!
Guide's Warning=길잡이의 경고
Waterlogged=물에 젖음
Compel Courage=용기 끌어내기
Stay in the Fight!=계속 싸워!
Bosun's Command=갑판장의 명령
Ravenous Young=굶주린 새끼들
Avenge the Fallen=쓰러진 이의 복수
Kingpin's Presence=두목의 존재감
Slime Trap=점액 덫
Air of Sickness=역병의 기운
You'll Pay for That=대가를 치르게 해 주마
Living Shield=살아 있는 방패
Greased Palms=뇌물
Cloak in Embers=잿불 두르기
Spell Break=주문 깨기
Unsettled Aura=불안정한 오라
Incessant Yammering=끝없는 수다
Whisper Earworm=속삭이는 귓속 벌레
Protean Anatomy=프로테안 신체 구조
Void Tendrils=공허의 촉수
Thesis Shield=논문 방패
Super Qi Blast=초강력 기 폭발
Ensnare=옭아매기
Sticky Spores=끈적한 포자
Never off the Hook=놓아주지 않으리
Repentant Defiance=참회의 저항
Entangling Slime=휘감는 점액
Chaotic Spawning=혼돈의 산란
Five Color Dance=오색 춤
Blasphemous Utterances=신성모독의 말
Transfer Protection=보호 넘겨주기
Inspiring Aura=사기를 북돋는 오라
Construct Trap=함정 만들기
Posse's Edge=추격대의 우위
Conduct the Experiment=실험하기
Medical Malpractice=의료 과실
Fetid Fumes=악취 나는 연기
Hunted Fear=쫓기는 공포
No Fight Fair=공정한 싸움은 없다
Feast on Fear=공포 먹어 치우기
Beguiling Presence=홀리는 존재감
Owe Money=빚
Calming Bioluminescence=마음을 가라앉히는 생체 발광
Natural Disguise=자연 위장
Hurl Net=그물 던지기
Distracting Whisper=정신 사나운 속삭임
Diplomatic Immunity=외교 면책
Lost Red Cap=잃어버린 붉은 모자
Fan Bolt=부채 화살
Inspiring Display=사기를 북돋는 시범
Inspiring Presence=사기를 북돋는 존재감
Sight Prey=사냥감 포착
Take Them Down!=쓰러뜨려!
Shared Confidence=함께 나누는 자신감
Dero Medicine=데로의 의술
Cleansing Earth=정화의 대지
Blood Soak=피에 젖기
Glutton's Feast=대식가의 만찬
Guiding Words=길잡이의 말
Mark of Fate=운명의 표식
Chant of Dominance=지배의 성가
Unluck Aura=불운의 오라
Break Legs!=다리를 부러뜨려!
Serene Mutagen (Lesser)=평온 혈청 (하급)
Spined Shield Spines=가시 방패의 가시
Command Bravery=용기를 명하기
Crystal Shards=수정 조각
Frost Vial=서리 병
Shining Symbol Weakness=빛나는 상징 약점
Call Upon the Ancient Life=고목의 생명 부르기
Bomber's Eye Elixir Cover Reduction=폭격수의 눈 엘릭서 엄폐 감소
Horn of Exorcism=퇴마의 뿔
Lion's Bite=사자의 이빨
Sip of Justice=정의의 한 모금
Improvised Weapon=즉석 무기
Bravo's Brew=용사의 맥주
Parry=튕겨내기
Antidote=해독제
Antiplague=질병 예방제
Potion of Acid Resistance=산성 저항 물약
Potion of Sonic Resistance=음파 저항 물약
Aeon Stone Resonance=에온 스톤 공명
Champion's Extra Damage=챔피언의 추가 피해
Undead Blood Magic=언데드 혈통 마법
Mutagenist Field Benefit=뮤타젠 학자 연구 이점
Twinned Defense=쌍수 방어
Elemental Blood Magic=원소 혈통 마법
Share Hunter's Edge=사냥꾼의 우위 나누기
Hag Blood Magic=해그 혈통 마법
Champion's Resistance=챔피언의 저항
Dueling Dance=결투의 춤
Marshal's Aura=마셜의 오라
Aberrant Blood Magic=이형 혈통 마법
Demonic Blood Magic=데몬 혈통 마법
Diabolic Blood Magic=데빌 혈통 마법
Fey Blood Magic=페이 혈통 마법
Angelic Blood Magic=천사 혈통 마법
Imperial Blood Magic=제국 혈통 마법
Rage Temporary Hit Points Immunity=분노 임시 HP 면역
Ricochet Stance=도탄 자세
Legendary Monster Warden=전설적인 괴물 대비
Roll the Bones of Fate=운명의 뼈 굴리기
Guardian's Deflection=수호자의 비껴내기
Remaining Air=남은 공기
Mounted=탈것에 탐
Cover=엄폐
Follow The Expert=전문가 따라 하기
Adverse Subsist Situation=불리한 생계유지 상황
Guidance Immunity=인도 면역
Shield Immunity=방패 면역
Current Spell=흐름 두르기'''.split('\n'):
    a,b=l.split('=',1); X[a]=b
B=set(re.findall(r'^#(\w{16})',open('tools/retranslate/done/effects_01.txt').read(),re.M))
p='data/store/effects.json'; raw=open(p).read(); J=json.loads(raw); n=0; keep=[]
for x in J:
    if x['_id'] not in B: continue
    m=re.match(r'^(Spell Effect|Effect|Stance|Aura): (.*)$',x['name_en'])
    if not m: keep.append((x['name_en'],x['name_ko'])); continue
    pre={'Spell Effect':'주문 효과','Effect':'효과','Stance':'자세','Aura':'오라'}[m[1]]; b=m[2]; k=S.get(b) or X.get(b)
    if b in X: k=X[b]
    if not k:
        q=re.match(r'^(.*) \(([^()]*)\)$',b)
        if q:
            bb=X.get(q[1]) or S.get(q[1])
            if bb:
                sf=SUF.get(q[2])
                if sf: k=f'{bb} ({sf})'
                else: keep.append(('접미?',q[2]))
    if not k:
        keep.append((x['name_en'],x['name_ko'])); k=re.sub(r'^[^:]*?(?:: ?|(?<=효과) )','',x['name_ko'])
    new=f'{pre}: {k}'.replace('}','')
    if new!=x['name_ko']: x['name_ko']=new; n+=1
ind=next(i for i in (None,1,2) if True and json.dumps(json.loads(raw)[:1])is not None)
s=json.dumps(J,ensure_ascii=False,separators=(',',':'))
print('같은 형식' if len(json.dumps(json.loads(raw),ensure_ascii=False,separators=(',',':')))==len(raw.rstrip('\n')) else '형식 다름')
open(p,'w').write(s+('\n' if raw.endswith('\n') else ''))
print(n); [print(' | '.join(k)) for k in keep]
