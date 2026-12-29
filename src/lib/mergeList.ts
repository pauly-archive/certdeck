// 기준 목록과 비교해 한쪽만 바뀐 항목을 반영합니다. 같은 항목을 다르게 편집하면 양쪽 모두 보존합니다.
export function mergeList<T>(base:T[], local:T[], remote:T[], key:(row:T)=>string, date:(row:T)=>string, limit:number) {
  const index = (list:T[]) => {
    const map = new Map(list.map(x=>[key(x),x]));
    if (map.size !== list.length || list.length > limit) throw new Error('목록의 개수와 중복을 확인해 주세요.');
    return map;
  };
  const b=index(base), l=index(local), r=index(remote);
  const same = (x?:T,y?:T) => JSON.stringify(x) === JSON.stringify(y);
  const rows:T[]=[];
  for (const k of new Set([...l.keys(),...r.keys()])) {
    const before=b.get(k), a=l.get(k), c=r.get(k);
    if (!same(a,c) && !same(a,before) && !same(c,before)) throw new Error('같은 항목이 양쪽에서 변경됐습니다. 두 목록을 유지합니다.');
    const chosen = same(a,before) ? c : a;
    if (chosen !== undefined) rows.push(chosen);
  }
  if (rows.length>limit) throw new Error('합친 목록이 저장 한도를 넘습니다. 두 목록을 유지합니다.');
  return rows.sort((x,y)=>Date.parse(date(y))-Date.parse(date(x)));
}
