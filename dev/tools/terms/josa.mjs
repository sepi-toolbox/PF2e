// 낱말을 바꾼 뒤 바로 뒤에 붙은 조사를 새 낱말의 받침에 맞춘다.  (예: 생물이 → 크리처가, 벌크를 → 부피를)
const H0 = 0xAC00, H1 = 0xD7A3;
// 영문·숫자로 끝나면 읽는 소리로 받침을 정한다 (L·M·N·R·0136789 → 받침 있음, R·L·1·7·8 → ㄹ)
const LAT_BAT = { l: 'ㄹ', m: 'ㅁ', n: 'ㄴ', r: 'ㄹ', '0': 'ㅇ', '1': 'ㄹ', '3': 'ㅁ', '6': 'ㄱ', '7': 'ㄹ', '8': 'ㄹ' };
export function batchim(word) {           // '' = 받침 없음, 'ㄹ' = ㄹ받침, 'o' = 그 밖의 받침
  const t = String(word).replace(/[\s)\]}'"」』>]+$/, '');
  const ch = t[t.length - 1]; if (!ch) return '';
  const c = ch.charCodeAt(0);
  if (c >= H0 && c <= H1) { const j = (c - H0) % 28; return j === 0 ? '' : (j === 8 ? 'ㄹ' : 'o'); }
  const l = LAT_BAT[ch.toLowerCase()]; return l ? (l === 'ㄹ' ? 'ㄹ' : 'o') : '';
}
// [받침 있을 때, 없을 때] — 뒤에 한글이 더 붙지 않을 때만(끝, 공백, 문장부호) 조사로 본다
const PAIRS = [['이라는', '라는'], ['이라고', '라고'], ['이라면', '라면'], ['이든지', '든지'], ['으로는', '로는'], ['으로도', '로도'], ['으로서', '로서'], ['으로써', '로써'], ['으로부터', '로부터'], ['으로만', '로만'],
  ['이나', '나'], ['이란', '란'], ['이며', '며'], ['이든', '든'], ['으로', '로'], ['이', '가'], ['을', '를'], ['은', '는'], ['과', '와']];
const ALL = [];
for (const [a, b] of PAIRS) { ALL.push([a, a, b]); ALL.push([b, a, b]); }
ALL.sort((x, y) => y[0].length - x[0].length);
export function fixJosa(newWord, rest) {   // rest = 바꾼 낱말 바로 뒤의 글자들. 고친 rest를 돌려준다
  const b = batchim(newWord);
  for (const [cur, withB, noB] of ALL) {
    if (!rest.startsWith(cur)) continue;
    const after = rest.charAt(cur.length);
    if (after && /[가-힣]/.test(after)) continue;          // 조사가 아니라 다른 낱말의 일부
    let want = b ? withB : noB;
    if (b === 'ㄹ' && /^으로/.test(withB)) want = noB;      // ㄹ받침 + 으로 → 로
    // '이'(주격)와 'ㅇ이다' 구분: 뒤가 한글이 아니면 주격으로 본다 (위에서 걸렀다)
    return want + rest.slice(cur.length);
  }
  return rest;
}
