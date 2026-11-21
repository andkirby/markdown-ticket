import { variable as v, frame, row, column, text, icon, tag, divider } from './primitives.mjs';
import { toggle, action, select, number, theme, setting, card, checks, summary, result } from './controls.mjs';
import { heading, workspace, mobile, mobileNavigation } from './shell.mjs';
import { descriptions } from './catalog.mjs';
const auto = () => text('Changes save automatically.',12,'text-muted');
const pageHeading = label => heading(label,descriptions[label],auto());
export function general(isMobile=false) {
  return (isMobile?heading('General',descriptions.General,tag('Autosave')):pageHeading('General'))
    +card('Project defaults','This browser',setting('Default project view','Open a project in your preferred view.',select('Board'),{mobile:isMobile}))
    +card('Project selector','All projects',setting('Visible project count','Show this many project chips before overflow.',number('9'),{mobile:isMobile,status:isMobile?'':'Saved'})+divider()+setting('Compact inactive projects','Use a smaller chip for other projects.',toggle(false),{mobile:isMobile}));
}
export function appearance() {
  return pageHeading('Appearance')
    +card('Interface & project colors','This browser',setting('Theme','Match your device, or choose a theme.',theme())+divider()+setting('Use project colors','Show accents on project chips and ticket cards.',toggle(true))+divider()+setting('Automatic colors','Assign a color to projects you have not customized.',toggle(true))+divider()+setting('Color style','Choose how project accents appear.',select('Plate')))
    +card('Custom project color','Personal · this installation',summary('MDT · Markdown Ticket','Indigo · #4338CA','Choose color'))
    +card('Ticket identity','All projects',setting('Type icon beside ticket key','Show the type directly after the ticket key.',toggle(true))+divider()+setting('Type icon inside badges','Include the type icon in ticket detail badges.',toggle(false)));
}
export function boardReading() {
  return pageHeading('Board & reading')
    +card('Navigation','This browser',setting('Pinned ticket rail','Keep your pinned tickets within easy reach.',toggle(true)))
    +card('Ticket card badges','This browser',text('Choose at least one badge.',13,'text-muted','w="fill"')+checks(false))
    +card('Markdown','This browser',setting('Markdown text size','Personal text size on this browser.',select('Comfortable')))
    +card('Ticket document shortcuts','All projects',summary('Pinned ticket documents','Requirements, Tasks, UAT · Owner managed','Configure…'));
}
export function links() {
  return pageHeading('Links & previews')+card('Automatic links','All projects',
    setting('Recognize links automatically','Detect ticket keys and document paths in Markdown.',toggle(true))
    +divider()+setting('Link ticket references','Open ticket references such as MDT-278.',toggle(true))
    +divider()+setting('Link document paths','Open supported relative Markdown paths.',toggle(true))
    +divider()+setting('Show hover previews','Preview linked tickets and documents.',toggle(true),{status:'Saved'})
    +divider()+setting('Validate document links','Check that document targets are available.',toggle(true)));
}
export function projects() {
  return heading('Projects',descriptions.Projects)
    +row('Selected project',tag('Current project')+select('MDT · Markdown Ticket',280))
    +card('Project details','Project · MDT',summary('Markdown Ticket','Project name, description and document locations.','Edit project…'))
    +card('Link sharing','Project · MDT',summary('Unlisted read-only','Anyone with the link can read. Hidden from public listings.','Change…')+divider()+row('Read-only share link',column('Link summary',text('Share link',14,'foreground','weight={600}')+text('https://tickets.example/share/mdt-review',13,'text-muted','w="fill"'))+action('Copy link')+action('Rotate…'),'px={20} py={18}')+text('Sharing does not grant permission to edit tickets.',12,'text-muted','w="fill"'))
    +row('Named access shortcut',text('For named access across several projects, open Access.',14,'text-muted','w="fill"')+action('Manage access'),'py={4}');
}
function accessEntry(name,detail) {
  return row(`Named access / ${name}`,column('Grant identity',row('Grant label',text(name,15,'foreground','weight={600}')+tag('Active'))+text(detail,13,'text-muted','w="fill" lineHeight={20}'))+action('Invite')+action('Revoke…'),'px={20} py={18} gap={16}');
}
export function access() {
  return heading('Access',descriptions.Access)+row('Named access actions',text('Named access',16,'foreground','weight={600} w="fill"')+action('Create read access…',true))
    +card('People with read access','Owner managed',accessEntry('Review partner','MDT, Documentation · Expires in 7 days')+divider()+accessEntry('Project partner','MDT, API · No expiry'))
    +text('Invite links grant read-only access to their assigned projects.',13,'text-muted','w="fill"');
}
export function system() {
  return pageHeading('System')
    +card('Discovery & releases','This installation',setting('Discover projects automatically','Find projects in the configured scan locations.',toggle(true))+divider()+setting('Check for stable releases','Allow anonymous official release checks. Off by default.',toggle(false)))
    +card('Browser tools','This browser',setting('Event history','Show the live event history panel.',toggle(true))+divider()+summary('Cached data','Clear local cached data and reload this browser.','Clear cache…'))
    +card('Build details','Owner managed',summary('Build identity','Inspect the frontend and backend build information.','View details'));
}
export function searchResults(isMobile=false) {
  return heading(isMobile?'3 matches for “type”':'Search settings',isMobile?'Across permitted settings.':'3 matches for “type” across permitted settings.')
    +row('Search scope filters',tag('All scopes')+(isMobile?select('Scope',124):tag('This browser')+tag('All projects')+tag('Project · MDT')))
    +column('Setting results',result('Type icon beside ticket key','Appearance / Ticket identity','Show the ticket type directly after its key.','All projects','On',true)
      +result('Type icon inside badges','Appearance / Ticket identity','Show the type icon in ticket detail badges.','All projects','Off')
      +result('Type badge visibility','Board & reading / Ticket card badges','Show the Type badge on board ticket cards.','This browser','Visible'),'gap={12}')
    +(isMobile?'':text('↑ ↓  Navigate results     Enter  Open setting     Esc  Clear search',12,'text-muted'));
}
export function shortViewport() {
  return heading('General','Changes save automatically when you finish a valid edit.')
    +card('Project selector','All projects',setting('Visible project count','Enter a whole number greater than 0.',number('0'),{error:'Not saved. Your current value is still 9.',retry:false})+divider()+setting('Compact inactive projects','Use a smaller chip for other projects.',toggle(false)));
}
export function primaryArtboards() {
  const content=[['general','General',general],['appearance','Appearance',appearance],['board-reading','Board & reading',boardReading],['links','Links & previews',links],['projects','Projects',projects],['access','Access',access],['system','System',system]];
  const boards=content.map(([slug,label,build],i)=>({slug:`${String(i+1).padStart(2,'0')}-${slug}`,name:`${String(i+1).padStart(2,'0')} · ${label} · autosave workspace`,jsx:workspace(`${String(i+1).padStart(2,'0')} · ${label} · autosave workspace`,label,build()),x:(i%3)*1520,y:Math.floor(i/3)*1080}));
  boards.push({slug:'08-search',name:'08 · Search · one canonical editor',jsx:workspace('08 · Search · one canonical editor','',searchResults(),{query:'type'}),x:1520,y:2160});
  boards.push({slug:'09-mobile-index',name:'09 · Mobile · settings index',jsx:mobile('09 · Mobile · settings index',heading('Settings','Find a category or search for a setting.')+mobileNavigation(),{index:true}),x:3040,y:2160});
  boards.push({slug:'10-mobile-general',name:'10 · Mobile · inline autosave',jsx:mobile('10 · Mobile · inline autosave',general(true)),x:3490,y:2160});
  boards.push({slug:'11-mobile-search',name:'11 · Mobile · search results',jsx:mobile('11 · Mobile · search results',searchResults(true),{query:'type'}),x:3940,y:2160});
  boards.push({slug:'16-short-viewport',name:'16 · Short viewport · autosave validation',jsx:workspace('16 · Short viewport · autosave validation','General',shortViewport(),{height:620}),x:0,y:4440});
  return boards;
}
