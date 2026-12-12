import io

# ui.tsx: ShortcutHelp can render inline in a header instead of floating
p = 'app/components/console/ui.tsx'
s = io.open(p, encoding='utf-8').read()
s = s.replace('export function ShortcutHelp() {', 'export function ShortcutHelp({ inline = false }: { inline?: boolean }) {', 1)
s = s.replace(
'''      <button
        onClick={() => setOpen(true)}
        title="Keyboard shortcuts"
        className="fixed bottom-4 right-4 z-40 flex h-9 w-9 items-center justify-center rounded-full border border-[#2A313B] bg-[#12151A] text-[15px] font-bold text-[#9AA3B0] hover:text-white"
      >
        ?
      </button>''',
'''      <button
        onClick={() => setOpen(true)}
        title="Keyboard shortcuts"
        className={
          inline
            ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#2A313B] bg-[#12151A] text-[15px] font-bold text-[#9AA3B0] hover:text-white"
            : "fixed bottom-4 right-4 z-40 flex h-9 w-9 items-center justify-center rounded-full border border-[#2A313B] bg-[#12151A] text-[15px] font-bold text-[#9AA3B0] hover:text-white"
        }
      >
        ?
      </button>''', 1)
io.open(p, 'w', encoding='utf-8').write(s)

# queue: inline help button, compact chips so rows stay one line
p = 'app/queue/page.tsx'
s = io.open(p, encoding='utf-8').read()
s = s.replace('    <ConsoleShell active="queue" source={source}>\n      <ShortcutHelp />',
              '    <ConsoleShell active="queue" source={source}>\n      <ShortcutHelp inline />', 1)
s = s.replace('''          <Link href="/dashboard?tab=simulator">
            <GhostButton>Score a transaction</GhostButton>
          </Link>''',
'''          <Link href="/dashboard?tab=simulator">
            <GhostButton>Score a transaction</GhostButton>
          </Link>''', 1)
s = s.replace('''                        <span className="flex flex-wrap gap-1">
                          {r.signals.slice(0, 3).map((s) => (
                            <Chip key={s}>{s}</Chip>
                          ))}
                          {r.signals.length > 3 && <Chip>+{r.signals.length - 3}</Chip>}
                        </span>''',
'''                        <span className="flex flex-nowrap gap-1 overflow-hidden">
                          {r.signals.slice(0, 2).map((s) => (
                            <Chip key={s} className="whitespace-nowrap">{s}</Chip>
                          ))}
                          {r.signals.length > 2 && <Chip className="whitespace-nowrap">+{r.signals.length - 2}</Chip>}
                        </span>''', 1)
io.open(p, 'w', encoding='utf-8').write(s)

# case + flow: inline help button
for p in ['app/case/[account]/page.tsx', 'app/flow/page.tsx']:
    s = io.open(p, encoding='utf-8').read()
    s = s.replace('      <ShortcutHelp />', '      <ShortcutHelp inline />', 1)
    io.open(p, 'w', encoding='utf-8').write(s)

print("ok")
