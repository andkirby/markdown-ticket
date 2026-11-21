import { variable as v, frame, row, column, text, icon, tag, divider } from './primitives.mjs';
import { action, input, select, check } from './controls.mjs';
import { workspace } from './shell.mjs';
import { appearance, boardReading, projects, access } from './screens.mjs';
const cancel=()=>'<Instance name="Cancel compound edit" of="Modal action" Role="Cancel" Size="78x40" Emphasis="Secondary" Label="Cancel" />';
const apply=label=>`<Instance name="Commit compound edit" of="Modal action" Role="Save" Size="98x40" Emphasis="Primary" Label=${JSON.stringify(label||'Apply')} />`;
function dialog(title,body,{label='Apply',description='',width=680}={}) {
  const head=row('Focused dialog header',text(title,21,'foreground','weight={600} w="fill"')+frame('Close editor',icon('x','text-muted',20),'w={40} h={40} flex="row" items="center" justify="center"'),'px={24} py={12}');
  const content=column('Focused dialog body',(description?text(description,14,'text-muted','w="fill" lineHeight={22}'):'')+body,'p={24} gap={20}');
  const footer=row('Compound edit actions',text('Changes apply together.',12,'text-muted','w="fill"')+cancel()+apply(label),'px={24} py={16} bg={'+v('bg-subtle')+'}');
  return frame(`Dialog / ${title}`,head+divider()+content+footer,`position="absolute" x={${(1440-width)/2}} y={96} w={${width}} h="hug" flex="col" rounded={${v('radius/dialog')}} bg={${v('background')}} stroke={${v('border')}} overflow="hidden"`);
}
const backdrop=()=>frame('Modal backdrop','', 'position="absolute" x={0} y={0} w={1440} h={1000} bg="#000000" opacity={0.48}');
function pinsBody() {
  const entries=[['requirements.md','Requirements'],['tasks.md','Tasks'],['uat.md','UAT']];
  const rows=entries.map(([path,label],i)=>row(`Pin draft / ${path}`,text(String(i+1),12,'text-muted')+column('Pin path and short label',row('Pin fields',input(path,276)+input(label,144))+text(i===0?'Ticket-relative path · optional short label':'',12,'text-muted'),'gap={4}')+column('Keyboard reorder actions',row('Move actions',action('Up')+action('Down'),'w="hug" gap={4}')+action('Remove'),'w="hug" gap={6}'),'items="start" gap={10}')).join('');
  return row('Pin ownership',tag('All projects')+text('Owner managed',12,'text-muted'))+column('Ordered document draft',rows,'gap={14}')
    +row('Add and defaults',action('Add document')+text('Restore defaults',13,'primary-text'))
    +column('Draft preview',text('Preview',14,'foreground','weight={600}')+row('Reader tabs preview',tag('Main')+tag('Requirements')+tag('Tasks')+tag('UAT'))+text('Main stays available. Missing files are skipped.',12,'text-muted','w="fill"'),'gap={10}');
}
function sharingBody() {
  const choices=[['Private','Only people with existing access can open it.',false],['Unlisted read-only','Anyone with the link can read. Hidden from listings.',true],['Public read-only','Anyone can read. Listed in the public project browser.',false]];
  return row('Project context',tag('Project · MDT')+text('Markdown Ticket',14,'foreground'))+column('Visibility draft',choices.map(([title,description,on])=>row(`Sharing choice / ${title}`,frame('Radio target',on?`<Ellipse name="Selected radio" w={8} h={8} fill={${v('primary-text')}} />`:'',`w={18} h={18} rounded={${v('radius/pill')}} flex="row" items="center" justify="center" stroke={${v(on?'primary-text':'border')}}`)+column('Visibility label',text(title,14,'foreground','weight={600}')+text(description,13,'text-muted','w="fill" lineHeight={20}')),`p={16} rounded={${v('radius/input')}} bg={${v(on?'state-active-bg':'bg-subtle')}}`)).join(''),'gap={10}')+text('This changes who can read the project. It never grants edit access.',13,'text-muted','w="fill" lineHeight={20}');
}
function accessBody() {
  return column('Access name',text('Name',14,'foreground','weight={600}')+input('Review partner'))
    +column('Project assignment',row('Assignment heading',text('Allowed projects',14,'foreground','weight={600} w="fill"')+tag('2 selected'))+input('Search projects…')+column('Project choices',check('MDT — Markdown Ticket',true)+check('DOCS — Documentation',true)+check('API — API platform',false),'gap={0}'))
    +column('Grant expiry',text('Expires after',14,'foreground','weight={600}')+select('7 days',240))
    +text('The token is shown once after creation. Invite links use one-time codes.',13,'text-muted','w="fill" lineHeight={20}');
}
export function focusedArtboards() {
  const swatches=['#4338CA','#2563EB','#0F766E','#BE123C'];
  const popover=column('Popover / Personal project color',row('Color popover heading',text('MDT color',16,'foreground','weight={600} w="fill"')+icon('x','text-muted',16))+text('Personal · this installation',12,'text-muted')+row('Preset color values',swatches.map((value,i)=>frame(`Color value / ${value}`,i===0?icon('check','primary-foreground',18):'',`w={44} h={44} flex="row" items="center" justify="center" rounded={${v('radius/input')}} bg="${value}"`)).join(''),'gap={12}')+input('#4338CA')+row('Color commit feedback',text('Saved',12,'text-muted','w="fill"')+text('Use automatic color',13,'primary-text')),
    `position="absolute" x={932} y={724} w={360} gap={18} p={20} bg={${v('background')}} stroke={${v('border')}} rounded={${v('radius/dialog')}} shadow="0 8 24 #0003"`);
  return [
    {slug:'12-color-popover',name:'12 · Project color · immediate popover',jsx:workspace('12 · Project color · immediate popover','Appearance',appearance(),{extra:popover}),x:0,y:3360},
    {slug:'13-pins-dialog',name:'13 · Pinned documents · compound dialog',jsx:workspace('13 · Pinned documents · compound dialog','Board & reading',boardReading(),{extra:backdrop()+dialog('Pinned ticket documents',pinsBody(),{description:'Choose the shortcuts used in both reader panes.'})}),x:1520,y:3360},
    {slug:'14-sharing-dialog',name:'14 · Project visibility · explicit apply',jsx:workspace('14 · Project visibility · explicit apply','Projects',projects(),{extra:backdrop()+dialog('Change project sharing',sharingBody(),{description:'Review the visibility before applying it.',label:'Apply'})}),x:3040,y:3360},
    {slug:'15-access-dialog',name:'15 · Named access · focused creation',jsx:workspace('15 · Named access · focused creation','Access',access(),{extra:backdrop()+dialog('Create read access',accessBody(),{label:'Create',description:'Grant read-only access to selected projects.'})}),x:1520,y:4440},
    {slug:'17-mobile-pins',name:'17 · Mobile · compound editor with fixed actions',jsx:mobilePins(),x:3040,y:4440}
  ];
}

function mobilePins() {
  const entries=[['requirements.md','Requirements'],['tasks.md','Tasks'],['uat.md','UAT']];
  const rows=entries.map(([path,label],i)=>column(`Mobile pin / ${path}`,text(`${i+1} · ${label}`,14,'foreground','weight={600}')+input(path)+input(label)+row('Accessible reorder and removal',action('Up')+action('Down')+action('Remove'),'gap={8}'),'gap={8}')).join('');
  const body=column('Scrollable compound editor viewport',column('Editor scroll content',tag('All projects')+text('Choose reader shortcuts. Changes apply together.',14,'text-muted','w="fill" lineHeight={22}')+rows+action('Add document')+text('Main stays available. Missing files are skipped.',12,'text-muted','w="fill"'),'gap={20}'),'h="fill" p={16} overflow="hidden"');
  const footer=row('Fixed mobile compound actions',text('3 pinned documents',12,'text-muted','w="fill"')+cancel()+apply('Apply'),'h={76} px={16} bg={'+v('bg-subtle')+'}');
  const scrollbar=frame('Editor scrollbar track','',`position="absolute" x={384} y={82} w={3} h={650} bg={${v('bg-muted')}}`)+frame('Editor scrollbar thumb','',`position="absolute" x={384} y={82} w={3} h={230} bg={${v('text-muted')}}`);
  return frame('17 · Mobile · compound editor with fixed actions',row('Mobile editor header',text('Pinned documents',20,'foreground','weight={600} w="fill"')+frame('Close editor',icon('x','text-muted',20),'w={44} h={44} flex="row" items="center" justify="center"'),'h={64} px={16}')+divider()+body+footer+scrollbar,`w={390} h={844} flex="col" bg={${v('background')}} rounded={${v('radius/dialog')}} overflow="hidden"`);
}
