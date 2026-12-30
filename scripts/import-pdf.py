"""Turn the college's lecture schedule PDF into src/data/timetables.json.
Usage: python3 scripts/import-pdf.py SCHEDULE.pdf ID START END [--end-is-a-guess]
The PDF has one page per weekday: branches down the side, hours along the top. Needs pdfplumber.
Stops if a box can't be read, a character is left over, or a subject has no name below."""
import json, re, sys
import pdfplumber

src, ident, start, end = sys.argv[1:5]
HOURS = [9, 10, 11, 12, 14, 15, 16, 17]
DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
ROMAN = {'II': 2, 'IV': 4, 'VI': 6, 'VIII': 8, 'X': 10}
# Names as printed on the PDF's abbreviations page. ASP is not listed there.
NAMES = {
    'ACP': 'Advanced Competitive Programming', 'AE': 'Analog Electronics', 'AER': 'Art of Engineering Research', 'AIML': 'Artificial Intelligence and Machine Learning',
    'ANM': 'Advanced Numerical Methods', 'ASP': '', 'BRM': 'Business Research Method', 'BT': 'Blockchain Technology', 'CCS': 'Cloud Computing and Services',
    'CCT': 'Cloud Computing Technology', 'CN': 'Computer Networks', 'CS': 'Control System', 'DC': 'Digital Communication', 'DE': 'Digital Electronics',
    'DIS': 'Distributed System', 'DL': 'Deep Learning', 'DM': 'Decision Modeling', 'DS': 'Data Structures', 'DTR': 'Drone Technology and Robotics',
    'E&I': 'Entrepreneurship and Innovation', 'EES': 'Ecology and Environment Sciences', 'FEM': 'Financial Engineering and Management', 'GAT': 'Game Theory', 'GT': 'Graph Theory',
    'HCI': 'Human Computer Interaction', 'HWS': 'Hardware Workshop', 'IIOTC': 'Industrial IoT Communication', 'IOTA': 'IoT and Applications', 'ISS': 'Information Security Systems',
    'M&I': 'Microprocessor and Interfacing', 'MAT': 'Mobile Application Technologies', 'MCOM': 'Mobile Computing', 'MDA': 'Multivariate Data Analysis', 'MES': 'Microcontroller and Embedded Systems',
    'MFC': 'Mathematical Foundations of Computing', 'ML': 'Machine Learning', 'MM': 'Marketing Management', 'NDO': 'Network Design and Optimization', 'NIC': 'Nature Inspired Computing',
    'OM': 'Operations Management', 'OOPS': 'Object Oriented Programming', 'OS': 'Operating Systems', 'OT': 'Optimization Techniques', 'P&S': 'Probability and Statistics',
    'POC': 'Principles of Communication', 'PR': 'Pattern Recognition', 'QC': 'Quantum Computing', 'RFCD': 'RF Circuit Design', 'S&S': 'Signals and Systems', 'SAS': 'Sensor for Autonomous System',
    'SDUHDL': 'System Design using HDL', 'SE': 'Software Engineering', 'SI': 'Statistical Inference', 'SSD': 'Secure System Design', 'TOC': 'Theory of Computation',
    'VLSISP': 'VLSI Signal Processing', 'WCT': 'Wireless Communication Technologies',
}
# Rows where the printed groups are shared between two branches, and the one to start from.
START_GROUP = {('IMT', 4): 'C3', ('IMT', 6): 'G2', ('IMG', 6): 'G1'}


def boxes():
    """Every filled box: weekday, row name, hour columns, lines of text."""
    for page in pdfplumber.open(src).pages[:5]:
        cells = max(page.find_tables(), key=lambda t: len(t.cells)).cells
        top = min(c[1] for c in cells)
        text = lambda x0, y0, x1, y1: [l for l in (page.crop((x0, y0, min(x1, page.width), y1)).extract_text(x_tolerance=1.5, y_tolerance=4) or '').split('\n') if l]
        head = [(text(*c)[0], c[0], c[2]) for c in sorted(c for c in cells if abs(c[1] - top) < 2) if text(*c)]
        cols = head[1:]
        assert [int(h[0][:2]) for h in cols] == [9, 10, 11, 12, 2, 3, 4, 5], head
        for r in sorted((c for c in cells if abs(c[0] - head[0][1]) < 2 and c[1] > top + 2), key=lambda c: c[1]):
            name, spans, read = text(*r)[0], set(), 0
            for c in cells:
                if c[0] > head[0][2] - 2 and r[1] - 1 <= (c[1] + c[3]) / 2 <= r[3] + 1:
                    span = tuple(i for i, h in enumerate(cols) if c[0] - 3 < (h[1] + h[2]) / 2 < c[2] + 3)
                    if span:
                        spans.add(span)
            assert sorted(i for s in spans for i in s) == list(range(8)), (head[0][0], name, spans)
            for s in sorted(spans):
                lines = text(cols[s[0]][1], r[1], cols[s[-1]][2], r[3])
                read += len(''.join(''.join(lines).split()))
                if lines:
                    yield head[0][0], name, s, lines
            whole = ''.join(''.join(text(head[0][2], r[1], cols[-1][2] + 15, r[3])).split())
            assert read == len(whole), ('text left over', head[0][0], name)


sets = {}
for day, row, span, lines in boxes():
    if row.startswith('B.TECH'):
        branches, sem = ['B.TECH IT (LE)'], 8
    else:
        b, sem = re.fullmatch(r'(.+?)\s*[-–]\s*([IVX]+)', row).groups()
        sem = ROMAN[sem]
        # First-year IMG sits with BEE in one section and with BMS in the other.
        branches = [b.split(' ')[0], f"IMG with {b.split(' ')[0]}"] if '+' in b else [b]
    found = []
    if '/' in lines[0].split('(')[0]:
        options = lines[0].split('/')
        n = 1 if 'IF' in options else 2
        found.append((f'Elective {n}', 'L', None, f"{', '.join(options[:-1])} or {options[-1]}"))
    else:
        for l in lines:
            if re.match(r'(\S ){4}', l):  # letters spaced out in the PDF: "D E ( S K )"
                l = l.replace(' ', '')
            m = re.match(r'([A-Z&]+)(?:\s+(LAB|Lab|TR))?(?:\s+(?:BATCH\s+)?([IVCG][I\d]*))?\s*\([A-Z\d/]+\)', l)
            if m:
                code, kind, group = m.groups()
                found.append((code, {None: 'L', 'TR': 'T'}.get(kind, 'P'), group, NAMES[code]))
            else:
                assert re.fullmatch(r'(LT|I|II)[-–\s\dLTI]*', l), ('cannot read', day, row, l)  # the room, wrapped to a second line
    assert found and (len(span) == 1 or all(k == 'P' for _, k, _, _ in found)), (day, row, lines)
    h0, h1 = HOURS[span[0]], HOURS[span[-1]]
    for b in branches:
        for code, kind, group, name in found:
            sets.setdefault((sem, b), []).append((code, name, kind, DAYS.index(day), f'{h0:02}:00', f'{h1:02}:55', group))

ORDER = ['BCS', 'IMT', 'BEE', 'BMS', 'IMG', 'IMG with BEE', 'IMG with BMS', 'B.TECH IT (LE)']
templates = []
for (sem, b), xs in sorted(sets.items(), key=lambda kv: (kv[0][0], ORDER.index(kv[0][1]))):
    groups = {x[6] for x in xs if x[6]}
    keep = START_GROUP.get((b, sem)) or ('I' if 'I' in groups else None)
    subjects = {}
    for x in xs:
        subjects.setdefault(x[0], x[1])
    # A class printed for one group only is marked 1: the student has to check it.
    slots = [[c, k, d, s, e] + ([1] if g else []) for c, _, k, d, s, e, g in xs if not g or not keep or g == keep]
    want, have = {(x[0], x[2]) for x in xs}, {(x[0], x[1]) for x in slots}
    assert want == have, (sem, b, 'the starting group misses', want - have)
    templates.append(dict(program=b, semester=sem, subjects=[[c, n] for c, n in subjects.items()], slots=sorted(slots, key=lambda x: (x[2], x[3], x[0]))))
json.dump(dict(id=ident, test=False, start=start, end=end, endGuess='--end-is-a-guess' in sys.argv, templates=templates),
          open('src/data/timetables.json', 'w'), separators=(',', ':'), ensure_ascii=False)
for t in templates:
    print(t['semester'], t['program'], len(t['subjects']), 'subjects', len(t['slots']), 'classes a week', sum(len(x) > 5 for x in t['slots']), 'to check')
