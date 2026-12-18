"""Small auditable subset of the pattern loop. All coordinates are mm.
No network, model, filenames, or sample-specific coefficients are required.
"""
from math import dist,isfinite
from collections import Counter
import hashlib,json

def seal(x):
    return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False,allow_nan=False,separators=(',',':')).encode()).hexdigest()

def rewalk(parts,links,tol=2):
    """Recompute each chain from actual vertices. Indices are inclusive, n wraps."""
    def path(chain):
        total=0
        if not chain: raise ValueError('empty edge chain')
        for i,k in chain:
            if not 0<=i<len(parts): raise ValueError('missing panel')
            p=parts[i]
            a,b=p['edges'][k]
            pts=p['pts']
            if not 0<=a<b<=len(pts): raise ValueError('edge range')
            total+=sum(dist(pts[j],pts[(j+1)%len(pts)]) for j in range(a,b))
        return total
    for link in links:
        a,b=path(link['left']),path(link['right'])
        error=a-b-link.get('ease',0)
        if not isfinite(error): raise ValueError('non-finite')
        yield dict(name=link['name'],leftMM=round(a,4),rightMM=round(b,4),
                   errorMM=round(error,4),passed=abs(error)<=tol)

def explain(pair,limit=5):
    if pair['r']<0: return ['多片']
    if pair['p']<0: return ['漏片']
    labels=[]
    for key,name in [('w','宽度'),('h','高度'),('d','轮廓')]:
        if not isfinite(pair[key]): raise ValueError('invalid distance')
        if abs(pair[key])>limit: labels.append(name)
    for key,name in [('valid','拓扑'),('qty','裁数'),('detail','细类或方向')]:
        if not pair[key]: labels.append(name)
    return labels

def diagnosis(pairs,n_pred,n_ref):
    for side,n in [('r',n_ref),('p',n_pred)]:
        if sorted(p[side] for p in pairs if p[side]>=0)!=list(range(n)):
            raise ValueError('every panel must occur exactly once')
    failures=[explain(p) for p in pairs]
    return dict(reasons=dict(Counter(x for row in failures for x in row)),
                passed=sum(not row for row in failures),total=len(pairs),
                whole=bool(pairs) and not any(failures))

def select(folds,candidates,evaluate,valid):
    """An adapter for paired style tests. evaluate never receives a holdout."""
    train=tuple(folds)
    if len(train)<2 or len(set(train))!=len(train): raise ValueError('distinct training styles required')
    winner=None
    for c in candidates:
        if not valid(c): continue
        per=[evaluate(c,t,tuple(x for x in train if x!=t)) for t in train]
        if not all(isfinite(v) for v in per): continue
        if winner is None or (sum(per)<sum(winner[1]) and all(a<=b for a,b in zip(per,winner[1]))):
            winner=(c,per)
    if winner is None: raise ValueError('no feasible candidate')
    return winner,seal(winner)
