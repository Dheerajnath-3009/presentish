"""Turn a timetable JSON (list of templates) into the compact file the app ships.
Usage: python3 scripts/import-timetables.py SOURCE.json START END "Label"
START/END replace the semester dates (YYYY-MM-DD)."""
import json, sys
src, start, end, label = sys.argv[1:5]
K = {'LECTURE': 'L', 'LAB': 'P', 'TR': 'T'}
out = []
for c in json.load(open(src)):
    out.append(dict(id=c['id'], program=c['program'], semester=c['semester'], batch=c['batch'],
        subjects=[[s['code'], s['name']] for s in c['subjects']],
        slots=[[x['subjectCode'], K[x['sessionType']], x['dayOfWeek'], x['startTime'], x['endTime']]
               for x in c['timetable'] if not x.get('batch') or x['batch'] == c['batch']]))
json.dump(dict(label=label, test='test' in label.lower(), start=start, end=end, templates=out),
          open('src/data/timetables.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(out), 'timetables')
