import urllib.request
import urllib.parse
import json

# Login as student
login_data = json.dumps({'email': 'apprenant@learntae.com', 'password': 'Student@1234!'}).encode()
req = urllib.request.Request('http://127.0.0.1:8000/api/auth/login', data=login_data, headers={'Content-Type': 'application/json'})
resp = json.loads(urllib.request.urlopen(req).read().decode())
token = resp['access_token']

# Test Quiz Generation with form data
import urllib.request
import mimetypes

boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW'
body = []
body.append(f'--{boundary}')
body.append('Content-Disposition: form-data; name="text_content"')
body.append('')
body.append('Le protocole SSH (Secure Shell) est un protocole cryptographique permettant de sécuriser les communications sur un réseau non sécurisé. Il utilise le chiffrement asymétrique avec des paires de clés publiques et privées. Le port par défaut standard est le port 22.')
body.append(f'--{boundary}')
body.append('Content-Disposition: form-data; name="quiz_type"')
body.append('')
body.append('qcm')
body.append(f'--{boundary}')
body.append('Content-Disposition: form-data; name="num_questions"')
body.append('')
body.append('3')
body.append(f'--{boundary}--')
body.append('')

body_bytes = '\r\n'.join(body).encode('utf-8')
req = urllib.request.Request(
    'http://127.0.0.1:8000/api/ai/quiz/generate',
    data=body_bytes,
    headers={
        'Content-Type': f'multipart/form-data; boundary={boundary}',
        'Authorization': f'Bearer {token}'
    }
)
res = json.loads(urllib.request.urlopen(req, timeout=40).read().decode())
print("GENERATED QUIZ ID:", res['id'])
print("QUIZ TITLE:", res['title'])
print("QUESTIONS COUNT:", len(res['questions']))
for q in res['questions']:
    print(f"  Q{q['id']}: {q['question']}")
    print(f"     Options: {q['options']}")
    print(f"     Correct: {q['correct_answer']}")

# Test submitting answers
sub_data = json.dumps({
    'quiz_id': res['id'],
    'answers': [
        {'question_id': q['id'], 'user_answer': q['correct_answer']}
        for q in res['questions']
    ]
}).encode('utf-8')

req_sub = urllib.request.Request(
    f"http://127.0.0.1:8000/api/ai/quiz/{res['id']}/submit",
    data=sub_data,
    headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {token}'}
)
sub_res = json.loads(urllib.request.urlopen(req_sub).read().decode())
print("\nSUBMITTED SCORE:", sub_res['score'], "%")
print("EARNED POINTS:", sub_res['earned_points'], "/", sub_res['total_points'])
print("EVALUATION:", sub_res['evaluated_details'][0]['feedback'])
