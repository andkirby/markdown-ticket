// Review mockups only. Render these JSX expressions through OpenPencil's render tool.
// Every UI paint uses the current document's MDT semantic variables.
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = dirname(fileURLToPath(import.meta.url));
const iconLibrary = existsSync(`${dir}/icon-library.json`) ? JSON.parse(readFileSync(`${dir}/icon-library.json`, 'utf8')) : {};
mkdirSync(`${dir}/jsx`, { recursive: true });
const v = n => `designVar(${JSON.stringify(n)})`;
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const text = (s, size=14, color='foreground', extra='') => `<Text name=${JSON.stringify(String(s).slice(0,80))} ${extra.includes('font=')?'':'font="Inter"'} size={${size}} color={${v(color)}} ${extra}>${esc(s)}</Text>`;
// Icon artwork needs explicit child-paint binding after render in this installed editor.
const icon = (name, color='text-muted', size=18) => {
  const label = `Settings icon / ${color} / ${name}`;
  const master = iconLibrary[`${label} / ${size}`];
  return master ? `<Instance name=${JSON.stringify(label)} of=${JSON.stringify(master.name)} />` : `<Icon name="lucide:${name}" label=${JSON.stringify(label)} size={${size}} />`;
};
const frame = (name, children, props='') => `<Frame name=${JSON.stringify(name)} ${props}>${children}</Frame>`;
const row = (name, children, extra='') => frame(name, children, `w="fill" h="hug" flex="row" items="center" gap={12} ${extra}`);
const col = (name, children, extra='') => frame(name, children, `w="fill" h="hug" flex="col" gap={8} ${extra}`);
const line = () => `<Rectangle name="Section divider" w="fill" h={1} fill={${v('bg-muted')}} />`;
const spacer = (h=12) => `<Frame name="Breathing room" w={1} h={${h}} />`;
const pill = (s, active=false) => frame(`Scope / ${s}`,text(s,12,active?'primary-text':'text-muted','weight={500}'),`w="hug" h={28} flex="row" items="center" px={10} rounded={${v('radius/pill')}} bg={${v(active?'state-active-bg':'bg-subtle')}}`);
const button = (s, primary=false, extra='') => frame(`Action / ${s}`,text(s,14,primary?'primary-foreground':'foreground','weight={600}'),`w="hug" h={40} flex="row" items="center" justify="center" px={16} rounded={${v('radius/input')}} bg={${v(primary?'primary':'bg-subtle')}} ${extra}`);
const select = (s,w=190) => frame(`Select / ${s}`,text(s)+icon('chevron-down','text-muted',16),`w={${w}} h={40} flex="row" items="center" justify="between" px={12} rounded={${v('radius/input')}} bg={${v('bg-subtle')}}`);
const numberInput = s => frame('Number input',text(s,14,'foreground','w="fill"')+col('Number steppers',icon('chevron-up','text-muted',12)+icon('chevron-down','text-muted',12),'w="hug" gap={0}'),`w={96} h={40} flex="row" items="center" px={12} rounded={${v('radius/input')}} bg={${v('bg-subtle')}}`);
const sw = on => `<Instance name="${on?'On':'Off'} / switch" of="Settings / Switch" State="${on?'On':'Off'}" />`;
const save = () => '<Instance name="Save edited setting" of="Modal action" Role="Save" Size="98x40" Emphasis="Primary" />';
const cancel = () => '<Instance name="Cancel current form" of="Modal action" Role="Cancel" Size="78x40" Emphasis="Secondary" />';
const setting = (label,desc,control,{mobile=false,highlight=false,meta=''}={}) => frame(`Setting / ${label}`,
  col('Label and description',text(label,14,highlight?'primary-text':'foreground','weight={600} w="fill"')+text(desc,13,'text-muted','w="fill" lineHeight={19}')+(meta?text(meta,12,'text-muted','w="fill"'):''),'gap={5}')+control,
  `w="fill" h="hug" flex="${mobile?'col':'row'}" items="${mobile?'start':'center'}" gap={${mobile?12:28}} py={16} ${highlight?`px={12} rounded={${v('radius/input')}} bg={${v('state-active-bg')}}`:''}`);
const section = (s,desc='') => col(`Section / ${s}`,text(s,16,'foreground','weight={600}')+(desc?text(desc,13,'text-muted','w="fill" lineHeight={19}'):''),'gap={5}');
const navs = [
  ['THIS BROWSER',[['Appearance','palette'],['Board & navigation','layout-dashboard'],['Reading','book-open']]],
  ['ALL PROJECTS',[['Shared display','panels-top-left'],['Links & previews','link'],['Access management','users']]],
  ['CURRENT PROJECT',[['Sharing','share-2']]],
  ['SYSTEM',[['Discovery & updates','folder-search'],['Diagnostics','activity']]]
];
function navItem(s,i,selected=false,mobile=false) {
  if(selected&&!mobile) return `<Instance name="Current destination / ${s}" of="Settings / Navigation item" Label=${JSON.stringify(s)} />`;
  return frame(`Navigate / ${s}`,icon(i,selected?'primary-text':'text-muted',16)+text(s,14,selected?'primary-text':'foreground',`w="fill" weight={${selected?600:400}}`)+(mobile?icon('chevron-right','text-subtle',16):''),`w="fill" h={${mobile?48:40}} flex="row" gap={10} items="center" px={12} rounded={${v('radius/input')}} ${selected?`bg={${v('state-active-bg')}}`:''}`);
}
function sidebar(active) {
  const groups = navs.map(([g,items])=>col(`Navigation group / ${g}`,text(g,12,'text-subtle','weight={600} letterSpacing={0.8}')+(g==='CURRENT PROJECT'?select('MDT · Markdown Ticket',204):'')+items.map(([s,i])=>navItem(s,i,active===s)).join(''),'gap={4}'));
  return frame('Settings navigation',groups.join('')+row('Owner session',icon('shield-check','text-subtle',14)+text('Owner session',12,'text-subtle'),'pt={8}'),`w={240} h="fill" flex="col" gap={18} p={18} bg={${v('bg-subtle')}}`);
}
function search(query='',w=644) {return `<Instance name="Search across all settings" of="Settings / Search field" w={${w}} Query=${JSON.stringify(query||'Search all settings…')} />`;}
const close = () => frame('Close settings',icon('x','text-muted',20),'w={40} h={40} flex="row" items="center" justify="center"');
function header(query='') { return frame('Fixed settings header',text('Settings',20,'foreground','weight={600} w={192}')+search(query)+close(),`w="fill" h={76} flex="row" items="center" justify="between" gap={24} px={24} bg={${v('background')}}`); }
function heading(title,desc,scope='This browser',saveCopy='Saves automatically') {return col('Destination heading',row('Scope and save behaviour',pill(scope)+text(saveCopy,12,'text-muted'))+text(title,26,'foreground','weight={600} w="fill"')+text(desc,14,'text-muted','w="fill" lineHeight={21}'),'gap={10}');}
function desktop(name,active,content,{h=800,query='',footer=''}={}) {
  return frame(name,header(query)+line()+frame('Navigation and content',sidebar(active)+frame('Current settings destination',frame('Scrollable settings content',content,`w="fill" h="fill" flex="col" gap={24} px={32} py={28}`)+(footer?footer:''),'w="fill" h="fill" flex="col"'),`w="fill" h="fill" flex="row"`),`w={1120} h={${h}} flex="col" rounded={${v('radius/dialog')}} bg={${v('background')}} overflow="hidden"`);
}
function theme(mobile=false) {return frame('Theme selection', ['Light','Dark','System'].map((s,i)=>frame(`Theme / ${s}`,icon(['sun','moon','monitor'][i],i===2?'primary-text':'text-muted',16)+text(s,13,i===2?'primary-text':'foreground',`weight={${i===2?600:400}}`),`w={${mobile?106:86}} h={40} flex="row" items="center" justify="center" gap={6} rounded={${v('radius/control-inset')}} ${i===2?`bg={${v('state-active-bg')}}`:''}`)).join(''),`w="hug" h="hug" flex="row" gap={2} p={2} rounded={${v('radius/input')}} bg={${v('bg-subtle')}}`);}
const appearance = heading('Appearance','Personalize the interface on this browser.')+col('Interface settings',section('Interface')+setting('Theme','Match your device, or choose a theme.',theme())+line()+setting('Default project view','The view you see when opening a project.',select('Board')),'gap={0}')+col('Project color settings',section('Project colors','Your color preferences are personal, even when a project is shared.')+setting('Use project colors','Show color accents on project chips and ticket cards.',sw(true))+line()+setting('Assign colors automatically','Give projects a color when no custom color is set.',sw(true))+line()+setting('Color style','Choose how project colors appear.',select('Plate'))+line()+setting('Custom project colors','Choose a color for an individual project.',button('Edit colors')),'gap={0}');
const boardPreview = (mobile=false) => frame('Preview / ticket card',row('Ticket identity',pill('MDT',true)+text('MDT-278',13,'primary-text','font="JetBrains Mono" weight={500}'))+text('Improve settings navigation',14,'foreground','weight={600} w="fill"')+row('Visible badge preview',pill('In progress')+pill('Medium')),
 `w="fill" h="hug" flex="col" gap={12} p={16} rounded={${v('radius/input')}} bg={${v('bg-subtle')}}`);
function checks(mobile=false){return frame('Visible badge options',['Status','Priority','Type','Phase','Related','Depends','Blocks','External references','Worktree'].map((s,i)=>frame(`Checkbox / ${s}`,frame('Checkbox',i<6?icon('check','primary-foreground',12):'',`w={18} h={18} rounded={${v('radius/xs')}} bg={${v(i<6?'primary':'background')}} stroke={${v(i<6?'primary':'border')}} flex="row" items="center" justify="center"`)+text(s,14),`w={${mobile?160:236}} h={${mobile?44:40}} flex="row" items="center" gap={10}`)).join(''),`w="fill" h="hug" flex="row" wrap gap={4} rowGap={0}`);}
const board = heading('Board & navigation','Choose what stays visible while you work.')+col('Pin rail group',section('Navigation')+setting('Pinned ticket rail','Keep pinned tickets within easy reach.',sw(true)),'gap={0}')+col('Badge selection',section('Visible card badges','Choose at least one badge. Changes apply immediately.')+checks()+boardPreview(),'gap={14}')+row('Density shortcut',icon('sliders-horizontal','primary-text',16)+text('For text size and spacing, use Density in the board toolbar.',13,'text-muted','w="fill"'),'p={12}');
function ownerRow(label,desc,control,changed=false) {return setting(label,desc,frame('Field controls and save',control+(changed?save():''),'w="hug" h="hug" flex="row" items="center" gap={12}'),{highlight:changed,meta:changed?'Unsaved change':''});}
const shared = row('Return to search results',icon('arrow-left','primary-text',16)+text('Back to results for “type”',13,'primary-text','weight={500}'))+heading('Shared display','Set a consistent interface for everyone who views your projects.','All projects','Owner managed · Save each edited setting')+col('Ticket key settings',section('Ticket identity')+ownerRow('Show type beside ticket key','Add the ticket type icon directly after the key.',sw(true),true)+line()+ownerRow('Show type in the type badge','Include a type icon inside ticket detail badges.',sw(false)),'gap={0}')+col('Shared selector settings',section('Project selector')+ownerRow('Visible project count','Maximum project chips shown before overflow.',numberInput('9'))+line()+ownerRow('Compact inactive projects','Use a smaller chip for projects that are not selected.',sw(false)),'gap={0}')+col('Identity preview',section('Preview')+row('Ticket identity preview',icon('arrow-up','prio-medium',16)+text('MDT-278',14,'primary-text','font="JetBrains Mono" weight={500}')+icon('sparkles','type-feature',16)+text('Improve settings navigation',14,'foreground'),'p={16} rounded={'+v('radius/input')+'} bg={'+v('bg-subtle')+'}'),'gap={12}');
function result(title,path,desc,scope,value,selected=false){return frame(`Search result / ${title}`,row('Result title',text(title,15,selected?'primary-text':'foreground','w="fill" weight={600}')+icon('arrow-up-right',selected?'primary-text':'text-muted',16))+text(path,12,'text-muted','w="fill"')+text(desc,13,'text-muted','w="fill" lineHeight={19}')+row('Result scope and current value',pill(scope)+text(value,12,'text-muted')),
`w="fill" h="hug" flex="col" gap={10} p={18} rounded={${v('radius/input')}} bg={${v(selected?'state-active-bg':'bg-subtle')}}`);}
const searchContent=col('Search heading',text('Search settings',26,'foreground','weight={600}')+text('3 matches for “type”',14,'text-muted')+row('Search scope filters',pill('All scopes',true)+pill('This browser')+pill('All projects')+pill('Project · MDT')),'gap={14}')+col('Results',result('Show type beside ticket key','All projects / Shared display / Ticket identity','Add the ticket type icon directly after the key.','Owner managed','On',true)+result('Show type in the type badge','All projects / Shared display / Ticket identity','Include a type icon inside ticket detail badges.','Owner managed','Off')+result('Type badge visibility','This browser / Board & navigation / Visible card badges','Show or hide the Type badge on board ticket cards.','This browser','Visible'),'gap={12}')+row('Search keyboard support',text('↑ ↓  Navigate',12,'text-muted')+text('Enter  Open setting',12,'text-muted')+text('Esc  Clear search',12,'text-muted'),'gap={24}');
function visibility(name,desc,selected=false){
  return frame(`Visibility / ${name}`,
    frame('Radio',selected?`<Ellipse name="Selected" w={8} h={8} fill={${v('primary-text')}} />`:'',`w={18} h={18} rounded={${v('radius/pill')}} stroke={${v(selected?'primary-text':'border')}} flex="row" items="center" justify="center"`)
      +col('Visibility label',text(name,14,'foreground','weight={600}')+text(desc,13,'text-muted','w="fill" lineHeight={19}')),
    `w="fill" h="hug" flex="row" gap={12} p={14} items="center" rounded={${v('radius/input')}} bg={${v(selected?'state-active-bg':'bg-subtle')}}`);
}
const sharing=heading('Project sharing','Control read-only access to Markdown Ticket.','Project · MDT','Owner managed · Save required')+col('Visibility choices',section('Who can view this project?')+visibility('Private','Only people with existing access can open it.')+visibility('Unlisted read-only','Anyone with the link can read. Hidden from public listings.',true)+visibility('Public read-only','Anyone can read. Listed in the public project browser.'),'gap={8}')+col('Share link',section('Share link')+row('Pending link',icon('link','text-muted',18)+text('Save to generate a read-only link.',14,'text-muted','w="fill"'),'p={16} rounded={'+v('radius/input')+'} bg={'+v('bg-subtle')+'}')+text('Sharing never gives permission to edit tickets.',12,'text-muted'),'gap={10}')+row('Named access entry',icon('users','primary-text',18)+text('Manage named access across projects',14,'primary-text','w="fill" weight={500}')+icon('arrow-up-right','primary-text',16),'py={4}');
const sharingFooter=frame('Sticky sharing form actions',text('Unsaved sharing change',13,'primary-text','w="fill"')+cancel()+save(),`w="fill" h={72} flex="row" gap={12} items="center" px={32} bg={${v('bg-subtle')}}`);
const links=heading('Links & previews','Make ticket references and document paths easier to follow.','All projects','Owner managed · Save each edited setting')+col('Link detection',section('Automatic links')+ownerRow('Recognize links automatically','Detect ticket keys and document paths in Markdown.',sw(true))+line()+ownerRow('Link ticket references','Turn references such as MDT-278 into ticket links.',sw(true))+line()+ownerRow('Link document paths','Open supported relative Markdown paths as documents.',sw(true)),'gap={0}')+col('Link behaviour',section('Previews & validation')+ownerRow('Show link previews','Preview linked tickets and documents on hover.',sw(false),true)+line()+ownerRow('Validate document links','Check that document targets are available.',sw(true)),'gap={0}');
function accessRow(name,projects,status){return frame(`Named access / ${name}`,row('Name and state',text(name,15,'foreground','weight={600} w="fill"')+pill(status))+text(projects,13,'text-muted','w="fill"')+row('Access actions',button('Generate invite')+button('Revoke'),'gap={8}'),`w="fill" h="hug" flex="col" gap={12} py={16}`);}
const access=heading('Access management','Manage named read-only access across selected projects.','All projects','Owner managed')+row('Access list heading',text('Named access',16,'foreground','weight={600} w="fill"')+button('Create read access',true))+col('Saved named access list',accessRow('Reviewer','MDT · Documentation   /   Expires in 7 days','Active')+line()+accessRow('Project partner','MDT · API   /   No expiry','Active'),'gap={0}')+frame('Access help',icon('shield-check','text-muted',18)+text('Each invite grants read-only access to its assigned projects. Manage project link sharing separately.',13,'text-muted','w="fill" lineHeight={20}'),`w="fill" h="hug" flex="row" gap={12} p={16} rounded={${v('radius/input')}} bg={${v('bg-subtle')}}`);
const reading=heading('Reading','Adjust ticket and document reading on this browser.')+col('Markdown preferences',section('Markdown')+setting('Markdown text size','Choose how comfortably rendered documents read.',select('Comfortable')),'gap={0}')+col('Pinned document entry',row('Owner-wide reader settings',text('Ticket reader',16,'foreground','weight={600} w="fill"')+pill('All projects'))+setting('Pinned ticket documents','Choose the document shortcuts shown in both reader panes.',button('Configure pins'))+text('Owner managed. The same shortcuts apply across all projects.',12,'text-muted','w="fill"'),'gap={10}');
function mobileHeader(back=false,query=''){return col('Fixed mobile header',row('Mobile title',(back?icon('arrow-left','foreground',20):'')+text('Settings',20,'foreground','weight={600} w="fill"')+close())+search(query,358),'px={16} py={12} gap={12}');}
function mobile(name,content,{back=false,query='',h=844,footer=''}={}){return frame(name,mobileHeader(back,query)+line()+frame('Scrollable mobile content',content,'w="fill" h="fill" flex="col" gap={22} p={16}')+footer,`w={390} h={${h}} flex="col" bg={${v('background')}} rounded={${v('radius/dialog')}} overflow="hidden"`);}
const mobileIndex=navs.map(([g,items])=>col(`Mobile group / ${g}`,text(g,12,'text-subtle','weight={600} letterSpacing={0.8}')+(g==='CURRENT PROJECT'?select('MDT · Markdown Ticket',358):'')+items.map(([s,i])=>navItem(s,i,false,true)).join(''),'gap={2}')).join('');
const mobileBoard=col('Board destination title',pill('This browser')+text('Board & navigation',24,'foreground','weight={600} w="fill"')+text('Saves automatically on this browser.',13,'text-muted'),'gap={10}')+setting('Pinned ticket rail','Keep pinned tickets within easy reach.',sw(true),{mobile:true})+line()+col('Mobile badge selection',section('Visible card badges','Choose at least one badge.')+checks(true)+boardPreview(true),'gap={14}');
const mobileSearch=col('Mobile search title',text('3 matches for “type”',21,'foreground','weight={600}')+row('Mobile scope filters',pill('All scopes',true)+pill('Scope filter ⌄')),'gap={14}')+col('Mobile results',result('Show type beside ticket key','All projects / Shared display','Add the type icon after the key.','Owner managed','On',true)+result('Show type in the type badge','All projects / Shared display','Add an icon inside type badges.','Owner managed','Off')+result('Type badge visibility','This browser / Board & navigation','Show the Type badge on cards.','This browser','Visible'),'gap={12}');
const shortContent=heading('Shared display','Manage the shared interface across projects.','All projects','Owner managed')+col('One edited field',section('Project selector')+ownerRow('Visible project count','Use a positive whole number.',numberInput('0'),true)+text('Enter a whole number greater than 0. Your saved value is still 9.',13,'primary-text','w="fill" lineHeight={20}')+line()+ownerRow('Compact inactive projects','Use a smaller chip for other projects.',sw(false)),'gap={8}');
const boards=[
 ['01-appearance',desktop('01 · Appearance · browser preferences','Appearance',appearance),0,0],
 ['02-search',desktop('02 · Search across every settings category','',searchContent,{query:'type'}),1200,0],
 ['03-shared-display',desktop('03 · Shared display · owner-managed destination','Shared display',shared,{query:'type'}),2400,0],
 ['04-sharing',desktop('04 · Project sharing · explicit save','Sharing',sharing,{footer:sharingFooter}),0,900],
 ['05-board',desktop('05 · Board and navigation · browser preferences','Board & navigation',board),1200,900],
 ['06-links',desktop('06 · Links and previews · human labels','Links & previews',links),2400,900],
 ['07-access',desktop('07 · Access management · named access list first','Access management',access),0,1800],
 ['08-reading',desktop('08 · Reading · preserve focused pin editor entry','Reading',reading),1200,1800],
 ['09-mobile-index',mobile('09 · Mobile settings index',mobileIndex),2400,1800],
 ['10-mobile-search',mobile('10 · Mobile search results',mobileSearch,{query:'type'}),2850,1800],
 ['11-mobile-board',mobile('11 · Mobile board preferences',mobileBoard,{back:true}),3300,1800],
 ['12-short-viewport',desktop('12 · Short viewport · validation remains beside field','Shared display',shortContent,{h:540}),0,2700]
];
for(const [name,jsx]of boards)writeFileSync(`${dir}/jsx/${name}.jsx`,jsx+'\n');
writeFileSync(`${dir}/manifest.json`,JSON.stringify(boards.map(([name,,x,y])=>({name,x,y})),null,2)+'\n');
console.log(`Generated ${boards.length} editable review artboards.`);

function noteCard(title,body,tag='') {return col(`Review / ${title}`,(tag?pill(tag,true):'')+text(title,18,'foreground','weight={600} w="fill"')+text(body,14,'text-muted','w="fill" lineHeight={22}'),'w="fill" p={22} gap={12} rounded={'+v('radius/input')+'} bg={'+v('bg-subtle')+'}');}
const direction = (title,sketch,benefit,cost,recommended=false) => col(title,
  pill(recommended?'Recommended':'Alternative',recommended)+text(title,19,'foreground','weight={600} w="fill"')
    +frame('Navigation concept sketch',sketch,`w="fill" h={148} flex="col" gap={10} p={16} rounded={${v('radius/input')}} bg={${v('background')}}`)
    +text(benefit,14,'foreground','w="fill" lineHeight={22}')+text(cost,13,'text-muted','w="fill" lineHeight={20}'),
  `w="fill" h="hug" p={22} gap={16} rounded={${v('radius/input')}} bg={${v(recommended?'state-active-bg':'bg-subtle')}}`);
const research = frame('Settings · audit, references and recommended direction',
  row('Proposal label',pill('MDT-278',true)+text('Design exploration · review before implementation',13,'text-muted'))
    +text('Find the setting. Understand its reach.',36,'foreground','weight={600} w="fill"')
    +text('Searchable by name, navigable by category, readable at a glance.',18,'text-muted','w="fill"')
    +section('What the current design asks users to figure out')
    +row('Audit findings',noteCard('Where is it?','Four broad tabs and no search make users guess where a control lives.')+noteCard('Who does it affect?','Browser preferences, shared display rules and project access sit together without consistent scope cues.')+noteCard('Did it save?','Immediate changes and explicit Save forms need different, visible feedback.'),'items="start" gap={20}')
    +section('Patterns worth borrowing — primary product references')
    +row('Reference patterns',noteCard('VS Code','Search plus explicit scope. Useful when settings belong to different contexts.','Search + scope')+noteCard('Notion','Select a search result, go to its settings page, briefly highlight the exact row.','Search → destination')+noteCard('Linear','Preferences grouped around tasks with concise labels and explanations.','Task-based grouping'),'items="start" gap={20}')
    +text('code.visualstudio.com/docs/configure/settings   ·   notion.com/help/workspace-settings   ·   linear.app/docs/account-preferences',12,'text-muted','w="fill"')
    +section('Three directions explored')
    +row('Direction comparison',
      direction('A · Improve the tabs',row('Tabs',pill('Appearance',true)+pill('Board'))+row('Tabs 2',pill('Sharing')+pill('Advanced'))+text('Search all settings',13,'text-muted'), 'Least disruption to familiar navigation.','Advanced remains broad; ownership is still mixed.')
      +direction('B · One searchable list',text('Search all settings',13,'primary-text')+line()+text('Theme · Default view · Links',13)+text('Badges · Access · Diagnostics',13),'Everything can be scanned or filtered.','Long pages mix save behaviors and lose project context.')
      +direction('C · Categories + scope',row('Scope sketch',pill('This browser',true)+text('Appearance',13))+row('Scope sketch 2',pill('All projects')+text('Shared display',13))+row('Scope sketch 3',pill('Project · MDT')+text('Sharing',13)),'Stable groups explain where a setting belongs.','More entries; mobile needs a clear category index.',true),'items="start" gap={20}')
    +frame('Recommendation rationale',text('Recommended: C',19,'primary-text','weight={600}')+text('Keep search global to Settings. Keep browsing organized by effect. Keep the existing persistence contracts.',16,'foreground','w="fill" lineHeight={25}'),`w="fill" h="hug" flex="col" gap={10} p={24} rounded={${v('radius/input')}} bg={${v('state-active-bg')}}`)
    +text('Walkthrough and source review completed on 10 Nov 2026. Recommendation is a design inference; no usability study or implementation is claimed.',12,'text-muted','w="fill" lineHeight={19}'),
  `w={1440} h="hug" flex="col" gap={26} p={40} bg={${v('background')}}`);

const state = (title,body,controls,tag='') => col(`State / ${title}`,(tag?pill(tag):'')+text(title,20,'foreground','weight={600} w="fill"')+text(body,14,'text-muted','w="fill" lineHeight={22}')+controls,`w="fill" h="hug" p={24} gap={16} rounded={${v('radius/input')}} bg={${v('bg-subtle')}}`);
const states = frame('Settings · consequential feedback and empty states',
  pill('MDT-278 · interaction review',true)+text('Every setting has a clear next step.',30,'foreground','weight={600} w="fill"')
    +text('These are local state examples. Scope, draft values and return context stay visible.',15,'text-muted','w="fill"')
    +row('Loading and failure',
      state('Loading settings','Loading the shared display preferences…',col('Loading placeholders','<Rectangle name="Skeleton label" w={210} h={14} fill={'+v('bg-muted')+'} />'+'<Rectangle name="Skeleton description" w={280} h={12} fill={'+v('bg-muted')+'} />','gap={12}'),'All projects')
      +state('Settings could not load','The saved configuration is unavailable. Try loading it again.',button('Retry'),'All projects'),'items="start" gap={24}')
    +row('No results and read-only',
      state('No settings match “coloursx”','Try another word or clear your search. Your current project stays MDT.',button('Clear search'),'Search')
      +state('Managed by the owner','Pinned ticket documents apply across all projects. Ask the owner to change these shortcuts.',text('requirements.md · tasks.md · uat.md',13,'foreground','w="fill" lineHeight={20}'),'Read-only value'),'items="start" gap={24}')
    +row('Validation and persistence failure',
      state('Enter a positive whole number','Visible project count must be greater than 0. The saved value is still 9.',row('Invalid count and save',numberInput('0')+button('Save')),'Field validation')
      +state('Changes could not be saved','Your draft is kept. Link previews are still using the last saved value.',row('Save error actions',button('Retry save',true)+button('Cancel')),'Save failure'),'items="start" gap={24}')
    +row('Empty access and staged color edit',
      state('No named access yet','Create read-only access for a person across selected projects.',button('Create read access',true),'Access management')
      +state('Custom project color','MDT · Markdown Ticket',row('Color draft',pill('#4338CA',true)+text('Unsaved change',13,'primary-text'))+row('Accent actions',cancel()+save()),'Personal · Save required'),'items="start" gap={24}')
    +row('Saved feedback',icon('check','primary-text',18)+text('Saved to this browser',14,'primary-text','weight={600}')+text('Announce success near the setting; do not move focus.',13,'text-muted','w="fill"'),'p={18} rounded={'+v('radius/input')+'} bg={'+v('state-active-bg')+'}'),
  `w={1120} h="hug" flex="col" gap={24} p={32} bg={${v('background')}}`);

const discovery = heading('Discovery & updates','Manage how this installation finds projects and checks for releases.','System','Owner managed · Save each edited setting')
  +col('Discovery group',section('Project discovery')+ownerRow('Discover projects automatically','Find project configurations in the configured scan locations.',sw(true)),'gap={0}')
  +col('Release checks',section('Release checks')+ownerRow('Check for stable releases','Allow anonymous checks for official stable releases. Off by default.',sw(false)),'gap={0}')
  +noteCard('Project locations','Projects use the scan locations configured for this installation.');
const diagnostics = heading('Diagnostics','Inspect this installation and manage local troubleshooting tools.','System','Scope is shown for each group')
  +col('Build provenance',row('Build scope',section('Build identity')+pill('Owner only'))+text('Frontend and backend build details',14,'foreground')+button('View build details'),'gap={12}')
  +col('Browser tools',row('Browser scope',section('Browser tools')+pill('This browser'))+setting('Event history','Show the live event history panel for troubleshooting.',sw(true))+line()+setting('Clear cached data','Clear local cached data and reload this browser.',button('Clear cache')),'gap={0}');
const more = [
 ['13-discovery',desktop('13 · Discovery and updates · system scope','Discovery & updates',discovery),1200,2700,'1501552592:7'],
 ['14-diagnostics',desktop('14 · Diagnostics · per-group scope cues','Diagnostics',diagnostics),2400,2700,'1501552592:7'],
 ['audit-directions',research,0,0,'1501552592:9'],
 ['interaction-states',states,0,500,'1501552592:8']
];
for(const [name,jsx]of more)writeFileSync(`${dir}/jsx/${name}.jsx`,jsx+'\n');
writeFileSync(`${dir}/review-manifest.json`,JSON.stringify(more.map(([name,,x,y,page])=>({name,x,y,page})),null,2)+'\n');
