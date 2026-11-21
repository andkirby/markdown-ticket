import { variable as v, frame, row, column, text, icon, tag, gap } from './primitives.mjs';
import { search, action } from './controls.mjs';
import { categories, descriptions } from './catalog.mjs';
export function navigation(active,query='') {
  const links=categories.map(label=>`<Instance name=${JSON.stringify(`Navigate / ${label}`)} of="Settings / Category row v2" Label=${JSON.stringify(label)} Selected={${label===active}} />`).join('');
  return frame('Settings navigation',text('Settings',24,'foreground','weight={600}')+search(query)+gap(8)+column('Category navigation',links,'gap={4}')+frame('Sidebar flexible space','','w={1} h="fill"')+row('Current capability',icon('shield-check','text-muted',16)+text('Owner session',12,'text-muted')),
    `w={264} h="fill" flex="col" gap={16} p={20} bg={${v('bg-subtle')}}`);
}
export function heading(title,description,extra='') {return column('Destination heading',extra+text(title,28,'foreground','weight={600} w="fill"')+text(description,14,'text-muted','w="fill" lineHeight={22}'),'gap={10}');}
export function workspace(name,active,content,{query='',height=1000,extra=''}={}) {
  const header=row('Application context',text('MDT',16,'primary-text','weight={700}')+text('/ Settings',14,'text-muted','w="fill"')+action('Back to board'),'h={64} px={24} bg={'+v('background')+'}');
  const body=frame('Settings workspace body',navigation(active,query)+frame('Settings content viewport',column('Bounded reading column',content,'w={880} maxW={880} gap={24}'),'w="fill" h="fill" flex="col" items="center" px={64} py={36}'),`w="fill" h="fill" flex="row"`);
  return frame(name,header+`<Rectangle name="Header divider" w="fill" h={1} fill={${v('bg-muted')}} />`+body+extra,`w={1440} h={${height}} flex="col" bg={${v('background')}} overflow="hidden"`);
}
export function mobile(name,content,{query='',index=false,height=844}={}) {
  const title=row('Mobile location',(index?'':icon('arrow-left','foreground',20))+text('Settings',20,'foreground','weight={600} w="fill"')+icon('x','text-muted',20),'h={44}');
  const fixed=column('Fixed mobile search',title+search(query,358),'gap={10} px={16} py={12}');
  return frame(name,fixed+`<Rectangle name="Mobile header divider" w="fill" h={1} fill={${v('bg-muted')}} />`+column('Mobile content viewport',content,'h="fill" gap={20} px={16} py={20}'),`w={390} h={${height}} flex="col" bg={${v('background')}} rounded={${v('radius/dialog')}} overflow="hidden"`);
}
export const mobileNavigation=()=>categories.map(label=>row(`Open / ${label}`,text(label,15,'foreground','w="fill"')+icon('chevron-right','text-muted',16),'h={52} px={12}')).join('');
