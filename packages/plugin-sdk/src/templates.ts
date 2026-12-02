/**
 * Files written by `bezier-plugin new`: manifest, a working main.js, editor types and a README.
 * One template for each common plugin kind.
 */

import type {
  Permission,
  PluginManifest,
} from '../../lessons/community/plugins/format/manifest.js';

export const TEMPLATES = {
  command: 'a command that reads the model and says something about it',
  panel: 'a panel beside the model that shows the model as data',
  exporter: 'a command that saves the model in a format of your own',
  look: 'a look: colours, type and corners for the whole app',
} as const;

export type Template = keyof typeof TEMPLATES;

const PERMISSIONS: Record<Template, Permission[]> = {
  command: ['project:read', 'ui:command'],
  panel: ['project:read', 'ui:panel', 'ui:command'],
  exporter: ['project:read', 'files:export', 'ui:command'],
  look: ['ui:look'],
};

/** A look's values, by token name; the rest stays Bezier's. Sizes are never a look's. */
const LOOK = {
  dark: { accent: '#ff7a45', select: '#ff7a45', 'grid-panel-radius': '10px' },
  light: { accent: '#d9541e', select: '#d9541e', 'grid-panel-radius': '10px' },
};

const CODE: Record<Template, string> = {
  command: `// Runs when Bezier starts the plugin. Add commands here; they appear under the plugin's name.

await bezier.commands.add('Count the steps', async () => {
  const model = await bezier.model.read();
  if (model === null) {
    await bezier.notify('Open a model first.');
    return;
  }
  const failed = model.steps.filter((step) => step.state !== 'ok').length;
  await bezier.notify(\`\${model.steps.length} steps, \${failed} not building.\`);
});
`,
  panel: `// A panel is an ordinary page, already dressed as Bezier: its tokens and its parts are
// here as bz-* classes, and follow the person's look, density and text size.

document.body.innerHTML = \`
  <ul class="bz-list" id="rows"></ul>
  <div class="bz-buttons"><button class="bz-button" id="more" type="button">More</button></div>\`;
const rows = document.getElementById('rows');

function row(label, value) {
  const item = document.createElement('li');
  item.className = 'bz-row';
  item.innerHTML = '<span class="bz-row__name"></span><span class="bz-row__trail"></span>';
  item.children[0].textContent = label;
  item.children[1].textContent = String(value);
  rows.append(item);
}

async function show() {
  const model = await bezier.model.read();
  rows.replaceChildren();
  if (model === null) row('Model', 'none open');
  else {
    row('Name', model.name);
    row('Steps', model.steps.length);
    row('Bodies', model.bodies.length);
    if (model.bounds) row('Size (mm)', model.bounds.size.join(' × '));
  }
}

// Menus are drawn by Bezier, so they look like every other one and are never cut off.
document.getElementById('more').addEventListener('click', async (event) => {
  const chosen = await bezier.ui.menu(
    [{ id: 'refresh', label: 'Read the model again' }, { id: 'hide', label: 'Hide' }],
    event.currentTarget.getBoundingClientRect(),
  );
  if (chosen === 'refresh') await show();
  if (chosen === 'hide') await bezier.panel.hide();
});

await bezier.commands.add('Show the model as data', async () => {
  await show();
  await bezier.panel.show('Model as data');
});
`,
  exporter: `// Saves the model's steps as CSV. The person confirms the file in Bezier's own dialog.

await bezier.commands.add('Export the steps as CSV', async () => {
  const model = await bezier.model.read();
  if (model === null) {
    await bezier.notify('Open a model first.');
    return;
  }
  const rows = [['id', 'type', 'name', 'state'], ...model.steps.map((s) => [s.id, s.type, s.name, s.state])];
  const csv = rows.map((cells) => cells.map((cell) => \`"\${String(cell).replaceAll('"', '""')}"\`).join(',')).join('\\n');
  const saved = await bezier.files.save(\`\${model.name}.csv\`, 'text/csv', csv);
  if (saved) await bezier.notify('Saved.');
});
`,
  look: `// A look plugin needs no code: its colours, type and corners are in plugin.json under "look".
// The person chooses it in Settings, Appearance, Look.
`,
};

export function scaffold(id: string, template: Template): Record<string, string> {
  const name = id.split('.').at(-1) ?? id;
  const manifest: PluginManifest = {
    format: 'bezier-plugin',
    version: 1,
    api: 1,
    id,
    name: name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' '),
    description: `${TEMPLATES[template].charAt(0).toUpperCase()}${TEMPLATES[template].slice(1)}.`,
    pluginVersion: '0.1.0',
    permissions: PERMISSIONS[template],
    ...(template === 'look' ? { look: LOOK } : {}),
  };
  return {
    'plugin.json': `${JSON.stringify(manifest, null, 2)}\n`,
    'main.js': CODE[template],
    'jsconfig.json': `${JSON.stringify({ compilerOptions: { checkJs: true, target: 'ES2022' }, include: ['main.js', 'bezier.d.ts'] }, null, 2)}\n`,
    'README.md': `# ${manifest.name}\n\n${manifest.description}\n\n## Develop\n\n\`\`\`bash\nnpx bezier-plugin dev     # then Bezier: Settings, Community, Writing a plugin, Load\nnpx bezier-plugin check   # what the store's review will say\nnpx bezier-plugin pack    # the .bezierplugin to publish\n\`\`\`\n`,
  };
}
