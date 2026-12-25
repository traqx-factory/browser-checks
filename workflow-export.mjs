// A made-up export with the kinds of step a small business might have. Writes the files of one project export into a folder.
import fs from 'node:fs'; import path from 'node:path';
const node = (namespace, code, props = {}) => ({ namespace, lang: 'nodejs20.x', props, uses: { registry: false, code } });
const flows = {
  'form-to-list-p_a1.json': { name: 'Form to list', triggers: [{ type: 'http', props: {} }], steps: [
    node('tidy', `import dayjs from "dayjs@1.11.13";
export default defineComponent({
  async run({ steps, $ }) {
    const { name, email } = steps.trigger.event.body;
    if (!email) return $.flow.exit("No email address");
    $.export("email", email.trim().toLowerCase());
    $.export("day", dayjs("2027-01-04").format("dddd"));
    return { name: name.trim(), from: process.env.SHOP_NAME };
  },
});
`),
    { namespace: 'count', lang: 'python3.12', props: {}, uses: { registry: false, code: `def handler(pd: "pipedream"):
    name = pd.steps["tidy"]["$return_value"]["name"]
    pd.export("letters", len(name))
    return {"upper": name.upper()}
` } },
    { namespace: 'shell', lang: 'bash', props: {}, uses: { registry: false, code: 'echo "from bash" >> $PIPEDREAM_EXPORTS.tmp\necho word=hello >> $PIPEDREAM_EXPORTS\n' } },
    node('save', `export default defineComponent({
  props: { store: { type: "data_store" } },
  async run({ steps, $ }) {
    const seen = (await this.store.get(steps.tidy.email)) || 0;
    await this.store.set(steps.tidy.email, seen + 1);
    await $.respond({ status: 201, headers: { "x-made-by": "test" }, body: { email: steps.tidy.email, day: steps.tidy.day, from: steps.tidy.$return_value.from, upper: steps.count.$return_value.upper, letters: steps.count.letters, word: steps.shell.word, times: seen + 1 } });
  },
});
`, { store: '<redacted>' }),
  ] },
  'Every-day/tick-p_b2.json': { name: 'Tick', triggers: [{ type: 'timer', props: { cron: '* * * * *', timezone: 'Europe/London' } }], steps: [node('tick', `export default defineComponent({ async run({ steps }) { return "ticked " + steps.trigger.event.timezone_configured?.timezone; } });\n`)] },
  'Post/tell-team-p_c3.json': { name: 'Tell the team', triggers: [{ type: 'http', props: {} }], steps: [{ namespace: 'tell', lang: 'nodejs20.x', uses: { registry: true, key: 'slack_v2-send-message', version: '0.1.0' }, props: { slack: { authProvisionId: 'apn_demo' }, conversation: 'C1', text: 'Hello' } }] },
};
const pythonOnly = { 'fetch-p_d4.json': { name: 'Fetch', triggers: [{ type: 'http', props: {} }], steps: [{ namespace: 'get', lang: 'python3.12', props: {}, uses: { registry: false, code: 'import urllib.request\ndef handler(pd: "pipedream"):\n    code = urllib.request.urlopen("https://traqxsoftware.com/robots.txt").status\n    pd.respond({"status": 200, "body": str(code)})\n' } }] } };
export const write = (dir, only) => {
  const files = Object.entries(only ? pythonOnly : flows).map(([p, w]) => [p, { schema: 'workflow.json/2026.01', description: '', inactive: false, settings: {}, deployments: {}, ...w }]);
  files.push(['manifest.json', { schema: 'project-export/2026.01', workflow_schema: 'workflow.json/2026.01', project_hashid: 'proj_test', exported_at: '2026-12-23T09:00:00Z', truncated: false, truncated_reason: null, limits: { workflows: 500, bytes: 268435456 }, workflows: files.map(([p, w]) => ({ hashid: p.match(/p_\w+/)[0], name: w.name, path: p, status: 'exported', warnings: [] })) }]);
  for (const [p, o] of files) { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), JSON.stringify(o, null, 2)); }
};
if (process.argv[2]) write(process.argv[2]);
