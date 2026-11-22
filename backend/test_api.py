import urllib.request
import json

req = urllib.request.urlopen('http://127.0.0.1:8000/api/courses')
courses = json.loads(req.read().decode())
linux_course = next(c for c in courses if 'Linux' in c['title'])
cid = linux_course['id']

url = f'http://127.0.0.1:8000/api/recommendations/resources?course_id={cid}&level=debutant'
rec = json.loads(urllib.request.urlopen(url).read().decode())
print(f"Linux Debutant Resources Count: {rec['total_resources']}")
for r in rec['resources']:
    print(f"  [{r['resource_type']}] {r['title']}")

url_inter = f'http://127.0.0.1:8000/api/recommendations/resources?course_id={cid}&level=intermediaire'
rec_inter = json.loads(urllib.request.urlopen(url_inter).read().decode())
print(f"\nLinux Intermediaire Resources Count: {rec_inter['total_resources']}")
for r in rec_inter['resources']:
    print(f"  [{r['resource_type']}] {r['title']}")

url_av = f'http://127.0.0.1:8000/api/recommendations/resources?course_id={cid}&level=avance'
rec_av = json.loads(urllib.request.urlopen(url_av).read().decode())
print(f"\nLinux Avance Resources Count: {rec_av['total_resources']}")
for r in rec_av['resources']:
    print(f"  [{r['resource_type']}] {r['title']}")
