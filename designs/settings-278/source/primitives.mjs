// OpenPencil authoring primitives, not application components.
export const variable = name => `designVar(${JSON.stringify(name)})`;
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const text = (value, size=14, color='foreground', props='') => `<Text name=${JSON.stringify(String(value).slice(0,80))} font="Inter" size={${size}} color={${variable(color)}} ${props}>${escape(value)}</Text>`;
export const frame = (name, children='', props='') => `<Frame name=${JSON.stringify(name)} ${props}>${children}</Frame>`;
export const column = (name, children, props='') => frame(name,children,`w="fill" h="hug" flex="col" gap={8} ${props}`);
export const row = (name, children, props='') => frame(name,children,`w="fill" h="hug" flex="row" gap={12} items="center" ${props}`);
export const divider = () => `<Rectangle name="Quiet row divider" w="fill" h={1} fill={${variable('bg-muted')}} />`;
export const icon = (name, color='text-muted', size=16) => {
  const label=`Settings icon / ${color} / ${name}`;
  const shapes={
    'x':'<path d="M6 6L18 18M18 6L6 18"/>',
    'chevron-down':'<path d="M6 9L12 15L18 9"/>',
    'chevron-up':'<path d="M6 15L12 9L18 15"/>',
    'arrow-left':'<path d="M19 12H5M12 19L5 12L12 5"/>',
    'arrow-up-right':'<path d="M7 17L17 7M7 7H17V17"/>',
    'chevron-right':'<path d="M9 6L15 12L9 18"/>',
    'check':'<path d="M5 12L10 17L19 6"/>',
    'sun':'<circle cx="12" cy="12" r="4"/><path d="M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M19 5L17.5 6.5M6.5 17.5L5 19"/>',
    'moon':'<path d="M20.9 13A9 9 0 0111 3.1A9 9 0 1020.9 13Z"/>',
    'monitor':'<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M8 21H16M12 16V21"/>',
    'shield-check':'<path d="M12 3L20 7V12C20 17 16 20 12 22C8 20 4 17 4 12V7Z"/><path d="M8 12L11 15L16 10"/>',
    'circle-alert':'<circle cx="12" cy="12" r="9"/><path d="M12 7V12M12 16H12.01"/>',
    'search':'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M16 16L21 21"/>'
  };
  const body=shapes[name];
  if(!body)throw new Error(`Missing local icon: ${name}`);
  return `<svg label=${JSON.stringify(label)} viewBox="0 0 24 24" size={${size}} color="#475569"><g fill="none" stroke="#475569" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">${body}</g></svg>`;
};
export const tag = label => frame(`Scope / ${label}`,text(label,12,'text-muted','weight={500}'),`w="hug" h={26} flex="row" px={10} items="center" rounded={${variable('radius/pill')}} bg={${variable('bg-subtle')}}`);
export const gap = height => frame('Layout spacing','',`w={1} h={${height}}`);
export const selected = `bg={${variable('state-active-bg')}}`;
