import { variable as v, column, text, icon } from './primitives.mjs';
export function assets() {
  const nav=`<Component name="Settings / Category row v2" w={224} h={44} flex="row" items="center" px={12} rounded={${v('radius/input')}} properties={[{id:'category-label',name:'Label',type:'TEXT',defaultValue:'General'},{id:'category-selected',name:'Selected',type:'BOOLEAN',defaultValue:'false'}]}>
    <Rectangle name="Current category surface" position="absolute" x={0} y={0} w={224} h={44} rounded={${v('radius/input')}} fill={${v('state-active-bg')}} visible={false} propertyRefs={[{propertyId:'category-selected',field:'VISIBLE'}]} />
    <Rectangle name="Current category signal" position="absolute" x={0} y={10} w={3} h={24} fill={${v('primary-text')}} visible={false} propertyRefs={[{propertyId:'category-selected',field:'VISIBLE'}]} />
    <Text name="Category label" font="Inter" size={${v('type/ui')}} color={${v('foreground')}} propertyRefs={[{propertyId:'category-label',field:'TEXT'}]}>General</Text>
  </Component>`;
  const search=`<Component name="Settings / Search v2" w={358} h={44} flex="row" items="center" gap={10} px={12} bg={${v('background')}} stroke={${v('border')}} rounded={${v('radius/input')}} properties={[{id:'search-query-v2',name:'Query',type:'TEXT',defaultValue:'Search settings…'}]}>
    ${icon('search','text-muted',16)}
    <Text name="Query" w="fill" font="Inter" size={${v('type/ui')}} color={${v('text-muted')}} propertyRefs={[{propertyId:'search-query-v2',field:'TEXT'}]}>Search settings…</Text>
    ${text('⌘ K',12,'text-muted')}
  </Component>`;
  return column('Settings v2 · shared navigation and search',text('Settings workspace / shared controls',24,'foreground','weight={600}')+text('One linked category row and search field across desktop and mobile.',14,'text-muted','w="fill"')+nav+search,'w={920} p={32} gap={24} bg={'+v('background')+'}');
}
