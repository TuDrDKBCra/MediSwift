import re

with open('src/components/layout/AppSidebar.tsx', 'r', encoding='utf-8') as f:
    text = f.read()

state_old = '''  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) return saved === 'true';
      return typeof window !== 'undefined' && window.innerWidth < 1200;
    } catch {
      return false;
    }
  });'''

state_new = '''  const [isPinned, setIsPinned] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) return saved === 'false';
      return false;
    } catch {
      return false;
    }
  });

  const [isHovered, setIsHovered] = useState(false);
  const isExpanded = isPinned || isHovered;

  const togglePin = () => {
    setIsPinned((v) => {
      const next = !v;
      localStorage.setItem(STORAGE_KEY, String(!next));
      return next;
    });
  };'''

text = text.replace(state_old, state_new)

render_old = '''  return (
    <aside
      className={\hidden md:flex flex-col shrink-0 transition-[width] duration-200 select-none border-r z-20 min-h-0 self-stretch \ \\}
      aria-label="Navegación principal de módulos"
    >'''

render_new = '''  return (
    <aside
      className={\hidden md:block shrink-0 transition-[width] duration-200 relative z-40 min-h-0 self-stretch \\}
      aria-label="Contenedor de barra lateral"
    >
      <div 
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={\bsolute top-0 left-0 bottom-0 flex flex-col transition-[width] duration-200 select-none border-r z-50 min-h-0 overflow-hidden \ \\}
        aria-label="Navegación principal de módulos"
      >'''

text = text.replace(render_old, render_new)

text = re.sub(r'</aside>\s*$', '      </div>\n    </aside>\n', text)

text = text.replace('onClick={() => setCollapsed((v) => !v)}', 'onClick={togglePin}')
text = text.replace('collapsed ?', '!isExpanded ?')
text = text.replace('!collapsed &&', 'isExpanded &&')
text = text.replace('!collapsed ?', 'isExpanded ?')
text = text.replace('{collapsed ?', '{!isExpanded ?')
text = text.replace('collapsed:', '!isExpanded:')
text = text.replace('collapsed &&', '!isExpanded &&')
text = text.replace('aria-expanded={!collapsed}', 'aria-expanded={isExpanded}')

with open('src/components/layout/AppSidebar.tsx', 'w', encoding='utf-8', newline='\n') as f:
    f.write(text)
