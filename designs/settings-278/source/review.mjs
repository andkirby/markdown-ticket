import { variable as v, row, column, text, tag, divider } from './primitives.mjs';
import { number, setting, card, toggle } from './controls.mjs';
const box=(title,body)=>column(title,text(title,17,'foreground','weight={600} w="fill"')+text(body,14,'text-muted','w="fill" lineHeight={22}'),'p={22} gap={12} rounded={'+v('radius/input')+'} bg={'+v('bg-subtle')+'}');
export function feedback() {
  return column('Settings v2 · autosave and compound-editor states',tag('MDT-278 · feedback contract')+text('Clear saving, without a Save button.',30,'foreground','weight={600} w="fill"')
    +card('Project selector','All projects',setting('Visible project count','Saving the new value…',number('8'),{status:'Saving…'})+divider()+setting('Compact inactive projects','Use smaller chips for other projects.',toggle(true),{status:'Saved'}))
    +card('Link previews','All projects',setting('Show hover previews','The last confirmed value is still On.',toggle(true),{error:'Couldn’t save Off. Your current setting is still On.'}))
    +row('Other feedback',box('Invalid input','Keep the draft beside the field. Explain the valid range. Do not send an invalid value.')+box('Connection lost','Keep the attempted value and show Retry. Do not report Saved before acknowledgement.'),'items="start" gap={20}')
    +row('Compound editor feedback',box('Changes not applied','Keep edits inside the focused dialog. Apply commits the full valid draft; Cancel discards it.')+box('No results','Keep the query and scope. Offer Clear search without switching projects.'),'items="start" gap={20}')
    +row('Permission and refresh feedback',box('Managed by the owner','Show a readable value when access allows it. Hide forbidden settings and search matches.')+box('Saved, refresh failed','Persistence succeeded. Retry the consumer refresh rather than repeating an access action.'),'items="start" gap={20}'),
    'w={1120} p={32} gap={24} bg={'+v('background')+'}');
}
export function architecture() {
  return column('Settings · architecture ownership and implementation gates',tag('MDT-278 · proposed architecture')+text('One behavior model, several focused surfaces.',32,'foreground','weight={600} w="fill"')
    +text('Accepted UX direction; runtime implementation is still pending.',16,'text-muted','w="fill"')
    +row('Surface owners',box('Settings workspace','Category, query, project context and return intent. A dedicated destination; no giant SettingsModal state object.')+box('Focused editors','Color popover, pinned-document dialog, sharing and access forms. Each owns only its draft and dismissal.'),'items="start" gap={24}')
    +text('↓  shared definitions and state  ↓',15,'primary-text','w="fill" textAlign="center"')
    +row('Shared frontend modules',box('Presentation catalog','Stable setting IDs, labels, help, keywords and editor references. Search and categories use the same entries; domain schemas stay authoritative.')+box('Settings state and mutation coordination','State keyed by setting + resource scope + project. Order writes, reject stale replies, retain failed attempts, distinguish saved values from drafts.'),'items="start" gap={24}')
    +text('↓  existing persistence interfaces  ↓',15,'primary-text','w="fill" textAlign="center"')
    +row('Persistence adapters',box('Browser preferences','Existing cookie/localStorage writers and local refresh behavior. These values never reach the owner API.')+box('Owner-managed configuration','Existing config, selector-state, project-sharing and access interfaces. Server authorization and validation are unchanged.'),'items="start" gap={24}')
    +box('Required before autosave ships','Serialize read → mutate → atomic replace by canonical file resource. Verify latest-value ordering and failures; atomic rename alone does not protect against lost updates.')
    +row('Two independent decisions',box('Persistence scope','This browser, personal installation, owner-wide, project. Navigation never silently changes where a value lives.')+box('Commit policy','Immediate controls; valid Enter/blur commit; compound Apply; explicit operation. Backend storage does not imply a Save button.'),'items="start" gap={24}')
    +box('Canonical ownership','settings.spec.md: composition. settings.interactions.md: behavior. Ticket architecture proposal: module seams and rollout gates. OpenPencil and exports: visual review. MDT-238: future unified registry.'),
    'w={1440} p={40} gap={24} bg={'+v('background')+'}');
}
export function research() {
  return column('Settings · reference synthesis and accepted upgrade',tag('MDT-278 · second-round direction')+text('Borrow the clarity. Keep MDT’s ownership rules.',32,'foreground','weight={600} w="fill"')
    +text('Reference supplied by the user: quiet settings workspace with sidebar search and compact row controls.',16,'text-muted','w="fill" lineHeight={24}')
    +row('Adopted reference patterns',box('Sidebar search','Search and category navigation share a fixed, recognizable place.')+box('Bounded reading column','Related rows live in quiet cards. Labels and controls stay close on wide displays.')+box('Progressive disclosure','Show the current value in the main page; open detailed work only when requested.'),'items="start" gap={24}')
    +row('Updated design choices',box('Seven task categories','General, Appearance, Board & reading, Links & previews, Projects, Access, System. Show ownership on each group.')+box('Autosave for ordinary preferences','Toggles and selections commit immediately. Text and numbers commit valid values on Enter or leaving the field.')+box('Focused transactions','Pin ordering and sharing changes keep one Apply action inside a dialog. Color selection uses a small immediate popover.'),'items="start" gap={24}')
    +box('What changes from round one','The four-tab modal and per-row Save treatment are superseded. The Settings workspace, task categories and explicit editor policy are the current target. First-round exports are archived outside the current review index.')
    +row('Primary research references',box('VS Code','Search, direct setting destinations and immediate preference changes.')+box('Notion','Search opens the canonical setting and highlights the relevant row.')+box('GNOME','Popovers stay small and simple; larger transactions use focused dialogs.'),'items="start" gap={24}')
    +text('Primary links and source findings are recorded in docs/CRs/MDT-278/settings.design-review.md.',13,'text-muted','w="fill"')
    +text('Static design review does not establish live autosave, access enforcement, scrolling or keyboard behavior.',13,'text-muted','w="fill"'),
    'w={1440} p={40} gap={28} bg={'+v('background')+'}');
}
