# Reads draft emails with Python's own mail parser, not the tool's code.
import email, email.policy, hashlib, json, sys
out = []
for f in sys.argv[1:]:
    with open(f, 'rb') as h: m = email.message_from_binary_file(h, policy=email.policy.default)
    body = m.get_body(('plain',))
    out.append({'to': [a.addr_spec for a in m['To'].addresses], 'subject': str(m['Subject']), 'unsent': m['X-Unsent'], 'body': body.get_content() if body else '',
                'files': [[a.get_filename(), a.get_content_type(), hashlib.sha256(a.get_payload(decode=True)).hexdigest()] for a in m.iter_attachments()],
                'defects': [str(d) for p in m.walk() for d in p.defects]})
print(json.dumps(out))
