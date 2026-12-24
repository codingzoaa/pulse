#!/usr/bin/env python3
"""미국 ETF 구성 종목: SEC Form N-PORT 분기 묶음에서 ETF별 최신 공시를 골라 data/us-etf/{A..Z}.json과 meta.json을 만듭니다.
사용: SEC_CONTACT=<연락용 이메일> python3 scripts/us-etf-holdings.py [출력 폴더]   (NPORT_ZIP을 주면 그 파일을 씁니다)
SEC는 자동 수집기에 연락처를 밝히라고 요구합니다. 연락처는 환경 변수로만 받고 출력하지 않습니다."""
import collections, csv, datetime, gzip, heapq, io, json, os, re, sys, tempfile, urllib.error, urllib.request, zipfile

SEC = 'https://www.sec.gov'
PAGE = SEC + '/data-research/sec-markets-data/form-n-port-data-sets'
LIST = 'https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt'
TOP = 10
csv.field_size_limit(10 ** 8)


def get(url, path=None):
    ua = 'Mozilla/5.0'
    if url.startswith(SEC):
        contact = os.environ.get('SEC_CONTACT', '').strip()
        if not contact:
            sys.exit('SEC_CONTACT가 없습니다. 저장소 비밀값에 연락용 이메일을 등록해 주세요.')
        if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', contact):
            sys.exit('SEC_CONTACT가 이메일 형식이 아닙니다.')
        ua = 'ETF holdings summary ' + contact
    try:
        res = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': ua, 'Accept-Encoding': 'gzip, deflate'}), timeout=120)
    except urllib.error.HTTPError as e:
        body = e.read(20000)
        body = gzip.decompress(body) if body[:2] == b'\x1f\x8b' else body
        why = re.sub(r'\s+', ' ', re.sub(r'<style.*?</style>|<[^>]+>', ' ', body.decode('utf-8', 'replace'), flags=re.S))
        raise SystemExit(f'{url} HTTP {e.code}: {why[:600]}')
    with res as r:
        if not path:
            raw = r.read()
            if raw[:2] == b'\x1f\x8b':
                raw = gzip.decompress(raw)
            return raw.decode('utf-8', 'replace')
        with open(path, 'wb') as f:
            while chunk := r.read(1 << 20):
                f.write(chunk)


def table(z, name):
    inner = next((n for n in z.namelist() if n.rsplit('/', 1)[-1].upper() == name + '.TSV'), None)
    if not inner:
        raise SystemExit(name + ' 표가 없습니다.')
    with z.open(inner) as f:
        rows = csv.reader(io.TextIOWrapper(f, 'utf-8', 'replace', newline=''), delimiter='\t', quoting=csv.QUOTE_NONE)
        head = [h.strip().upper() for h in next(rows)]
        for r in rows:
            if len(r) == len(head):
                yield dict(zip(head, r))


def date(s):
    for f in ('%Y-%m-%d', '%d-%b-%Y', '%m/%d/%Y', '%Y%m%d'):
        try:
            return datetime.datetime.strptime(s.strip()[:11].strip(), f).strftime('%Y-%m-%d')
        except ValueError:
            pass
    return ''


def num(s):
    try:
        return float(s)
    except (TypeError, ValueError):
        return None


def clean(s):
    s = re.sub(r'\s+', ' ', s or '').strip()
    return '' if s.upper() in ('N/A', 'NA', 'NONE', 'NULL', 'XXXX') else s[:70]


def etf_list():
    lines = get(LIST).splitlines()
    head = lines[0].split('|')
    i, n, e, t = (head.index(k) for k in ('Symbol', 'Security Name', 'ETF', 'Test Issue'))
    rows = [x.split('|') for x in lines[1:]]
    out = {c[i]: c[n] for c in rows if len(c) == len(head) and c[e] == 'Y' and c[t] == 'N' and re.fullmatch('[A-Z]{1,5}', c[i])}
    if len(out) < 3000:
        raise SystemExit('ETF 목록이 너무 짧습니다.')
    return out


def build(z, etfs, by_series, by_cik):
    subs = {r['ACCESSION_NUMBER']: (date(r['REPORT_DATE']), date(r['FILING_DATE'])) for r in table(z, 'SUBMISSION')}
    cik = {r['ACCESSION_NUMBER']: r['CIK'].lstrip('0') for r in table(z, 'REGISTRANT')}
    best = {}
    for r in table(z, 'FUND_REPORTED_INFO'):
        acc = r['ACCESSION_NUMBER']
        syms = by_series.get(r['SERIES_ID'].strip()) or (by_cik.get(cik.get(acc, ''), []) if not r['SERIES_ID'].strip().startswith('S0') else [])
        for s in syms:
            if s in etfs and subs.get(acc, ('',))[0] and (s not in best or subs[acc] > subs[best[s][0]]):
                best[s] = (acc, clean(r['SERIES_NAME']), num(r['NET_ASSETS']))
    funds = {}
    for s, (acc, name, net) in best.items():
        funds.setdefault(acc, dict(syms=[], name=name, net=net, date=subs[acc][0], n=0, top=[], mix=collections.Counter(), geo=collections.Counter(), der={}))['syms'].append(s)
    own, cusip = {}, collections.defaultdict(collections.Counter)
    for r in table(z, 'FUND_REPORTED_HOLDING'):
        f = funds.get(r['ACCESSION_NUMBER'])
        if not f:
            continue
        p, h = num(r['PERCENTAGE']), r['HOLDING_ID']
        f['n'] += 1
        if clean(r['DERIVATIVE_CAT']):
            f['der'][h] = [r['DERIVATIVE_CAT'].strip().upper(), clean(r['ISSUER_NAME']) or clean(r['ISSUER_TITLE']), None]
            own[h] = r['ACCESSION_NUMBER']
            continue
        if p is None:
            continue
        f['mix'][r['ASSET_CAT'].strip().upper() or 'OTHER'] += p
        f['geo'][r['INVESTMENT_COUNTRY'].strip().upper()] += p
        item = (abs(p), h, p, clean(r['ISSUER_NAME']) or clean(r['ISSUER_TITLE']), clean(r['ISSUER_TITLE']), r['ASSET_CAT'].strip().upper(), r['ISSUER_CUSIP'].strip())
        (heapq.heappush if len(f['top']) < TOP else heapq.heappushpop)(f['top'], item)
    want = {x[1]: x[6] for f in funds.values() for x in f['top']}
    tick = {}
    for r in table(z, 'IDENTIFIERS'):
        t = clean(r['IDENTIFIER_TICKER']).upper()
        if r['HOLDING_ID'] in want and re.fullmatch(r'[A-Z]{1,5}([./ ][A-Z]{1,2})?', t):
            tick[r['HOLDING_ID']] = t
            if len(want[r['HOLDING_ID']]) == 9:
                cusip[want[r['HOLDING_ID']]][t] += 1
    # 파생상품은 평가손익만 비중으로 신고되므로, 기초자산 이름과 계약 금액(순자산 대비)을 따로 모읍니다.
    for tb, cols in (('DESC_REF_INDEX_BASKET', ('INDEX_NAME', 'NARRATIVE_DESC')), ('DESC_REF_OTHER', ('ISSUER_NAME', 'ISSUE_TITLE'))):
        for r in table(z, tb):
            if r['HOLDING_ID'] in own:
                nm = next((clean(r[c]) for c in cols if clean(r[c])), '')
                if nm:
                    funds[own[r['HOLDING_ID']]]['der'][r['HOLDING_ID']][1] = nm
    for tb in ('NONFOREIGN_EXCHANGE_SWAP', 'FUT_FWD_NONFOREIGNCUR_CONTRACT'):
        for r in table(z, tb):
            if r['HOLDING_ID'] in own:
                funds[own[r['HOLDING_ID']]]['der'][r['HOLDING_ID']][2] = num(r['NOTIONAL_AMOUNT'])
    out = {}
    for f in funds.values():
        top = []
        for _, h, p, nm, title, cat, cu in sorted(f['top'], reverse=True):
            t = tick.get(h) or (cusip[cu].most_common(1)[0][0] if cusip.get(cu) else '')
            top.append([t, nm if cat.startswith('E') or not title else title, round(p, 2), cat])
        der = {}
        for kind, nm, amt in f['der'].values():
            if kind == 'FWD' and amt is None:
                continue  # 환헤지용 선도환
            d = der.setdefault((kind, nm), [0, 0.0])
            d[0] += 1
            d[1] += abs(amt or 0)
        net = f['net'] or 0
        dl = [[k, nm, c, round(a / net * 100, 1) if net > 0 and a else None] for (k, nm), (c, a) in der.items() if nm]
        dl.sort(key=lambda x: (-(x[3] or 0), -x[2]))
        row = dict(n=f['name'], d=f['date'], c=f['n'], t=top,
                   m={k: round(v, 1) for k, v in f['mix'].most_common(4) if abs(v) >= .1},
                   g={k: round(v, 1) for k, v in f['geo'].most_common(3) if k and abs(v) >= 1})
        if dl:
            row['x'] = dl[:5]
        for s in f['syms']:
            out[s] = row
    return out


def main():
    dst = sys.argv[1] if len(sys.argv) > 1 else 'data/us-etf'
    meta_path = os.path.join(dst, 'meta.json')
    old = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    zpath, period = os.environ.get('NPORT_ZIP'), os.environ.get('NPORT_PERIOD', '')
    if not zpath:
        print('tickers', len(get(SEC + '/files/company_tickers_mf.json')), flush=True)
        found = sorted(set(re.findall(r'/([^"\s]*?(\d{4}q[1-4])_nport\.zip)', get(PAGE))), key=lambda x: x[1])
        if not found:
            raise SystemExit('N-PORT 파일 목록을 찾지 못했습니다.')
        path, period = found[-1]
        if old.get('period') == period and not os.environ.get('FORCE'):
            print('이미 최신입니다:', period)
            return
        zpath = os.path.join(tempfile.mkdtemp(), 'nport.zip')
        get(SEC + '/' + path.lstrip('/'), zpath)
    etfs = etf_list()
    mf = json.loads(get(SEC + '/files/company_tickers_mf.json'))
    fi = {k: i for i, k in enumerate(mf['fields'])}
    by_series, by_cik = collections.defaultdict(list), collections.defaultdict(list)
    for r in mf['data']:
        by_series[r[fi['seriesId']]].append(r[fi['symbol']])
    # SPY 같은 신탁형 ETF는 시리즈 번호가 없어 회사 번호로 잇습니다.
    for r in json.loads(get(SEC + '/files/company_tickers.json')).values():
        by_cik[str(r['cik_str'])].append(r['ticker'])
    with zipfile.ZipFile(zpath) as z:
        out = build(z, etfs, by_series, by_cik)
    if len(out) < 2000 and not os.environ.get('SMALL_OK'):
        raise SystemExit(f'ETF가 {len(out)}개뿐이라 저장하지 않습니다.')
    # 이번 분기 묶음에 없는 ETF는 이전 공시를 그대로 둡니다(상장 폐지된 것은 뺍니다).
    for c in map(chr, range(65, 91)):
        p = os.path.join(dst, c + '.json')
        if os.path.exists(p):
            for s, v in json.load(open(p)).items():
                if s in etfs and (s not in out or out[s]['d'] < v['d']):
                    out[s] = v
    os.makedirs(dst, exist_ok=True)
    for c in map(chr, range(65, 91)):
        with open(os.path.join(dst, c + '.json'), 'w') as f:
            json.dump({s: out[s] for s in sorted(out) if s[0] == c}, f, ensure_ascii=False, separators=(',', ':'))
    dates = sorted(v['d'] for v in out.values())
    meta = dict(source='SEC Form N-PORT', period=period, listed=len(etfs), count=len(out), oldest=dates[0], newest=dates[-1])
    json.dump(meta, open(meta_path, 'w'), ensure_ascii=False)
    print(meta)


if __name__ == '__main__':
    main()
