// Run against the live document after render. Restricts changes to MDT-278 pages.
const pages = figma.root.children.filter(p => p.name.startsWith('Settings ·'));
const vars = Object.fromEntries(figma.getLocalVariables().map(v => [v.name, v]));
const theme = figma.getLocalVariableCollections().find(c => c.name === 'MDT semantic');
const light = theme.modes.find(m => m.name === 'Light').modeId;
await figma.loadFontAsync({ family: 'JetBrains Mono', style: 'Medium' });
let labels = 0;
let paints = 0;
for (const page of pages) {
  for (const root of page.children) {
    const master = root.type === 'COMPONENT' || root.type === 'COMPONENT_SET';
    figma.graph.updateNode(root.id, { variableModes: master ? {} : { [theme.id]: light } });
  }
  for (const node of page.findAll(n => n.type === 'TEXT')) {
    if (node.fontSize < 12) { node.fontSize = 12; labels++; }
    const metric = { 14: 'type/ui', 12: 'type/ui-sm' }[node.fontSize];
    if (metric) figma.graph.bindVariable(node.id, 'fontSize', vars[metric].id);
    if (node.characters === 'Unsaved change' || node.characters.startsWith('All projects / Shared display')) {
      figma.graph.bindVariable(node.id, 'fills/0/color', vars['text-muted'].id);
    }
    // The installed editor offers Regular and Medium, not Semi Bold, for this font.
    if (node.fontName.family === 'JetBrains Mono') node.fontName = { family: 'JetBrains Mono', style: 'Medium' };
  }
  for (const node of page.findAll(n => n.name.startsWith('Settings / Icon /') || n.name.startsWith('Settings icon / ') || n.name.startsWith('lucide:'))) {
    node.fills = [];
    const token = node.name.startsWith('Settings icon / ') ? node.name.split(' / ')[1] : node.name.startsWith('Settings / Icon /') ? node.name.split(' / ')[2] : 'text-muted';
    for (const vector of node.findAll(n => n.type === 'VECTOR')) {
      const raw = figma.graph.getNode(vector.id);
      for (const kind of ['fills','strokes']) for (let i=0;i<raw[kind].length;i++) {
        if (raw[kind][i].type === 'SOLID') { figma.graph.bindVariable(vector.id, `${kind}/${i}/color`, vars[token].id); paints++; }
      }
    }
  }
  // Older artwork in the new search/navigation masters may retain imported names.
  for (const vector of page.findAll(n => n.type === 'VECTOR')) {
    const raw = figma.graph.getNode(vector.id);
    for (const kind of ['fills','strokes']) for (let i=0;i<raw[kind].length;i++) {
      const paint=raw[kind][i];
      if (paint.type === 'SOLID' && paint.color.r<0.001 && paint.color.g<0.001 && paint.color.b<0.001) {
        figma.graph.bindVariable(vector.id,`${kind}/${i}/color`,vars['text-muted'].id);
      }
    }
  }
  // Make the intentional short-height navigation viewport legible in a static mockup.
  const short = page.children.find(n => n.name.startsWith('16 ·'));
  if (short) {
    const nav = short.findOne(n => n.name === 'Settings navigation');
    nav.clipsContent = true;
    for (const old of nav.children.filter(n => n.name.startsWith('Navigation scrollbar'))) old.remove();
    for (const [name,height,token] of [['track',nav.height-24,'bg-muted'],['thumb',150,'text-subtle']]) {
      const bar = figma.createRectangle();
      nav.appendChild(bar);
      bar.name = `Navigation scrollbar / ${name}`;
      bar.layoutPositioning = 'ABSOLUTE';
      bar.x=258; bar.y=12; bar.resize(3,height); bar.cornerRadius=3;
      figma.graph.bindVariable(bar.id,'fills/0/color',vars[token].id);
      figma.graph.bindVariable(bar.id,'cornerRadius',vars['radius/pill'].id);
    }
  }
}
return { pages: pages.map(p=>p.name), readabilityLabels: labels, iconPaints: paints, themeCollection: theme.name };
