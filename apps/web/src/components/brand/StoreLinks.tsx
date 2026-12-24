const LINKS = [
  { href: 'https://play.google.com/store/apps/details?id=com.helpapp.mobile', small: 'Get it on', big: 'Google Play', icon: 'M4 2.6v18.8c0 .5.5.8.9.5L14 12 4.9 2.1c-.4-.3-.9 0-.9.5Zm11.1 8.3 2.6-2.8L7.4 2.3l7.7 8.6Zm0 2.2-7.7 8.6 10.3-5.8-2.6-2.8Zm1.1-1.1 2.8 3 2.4-1.4c1-.6 1-2.6 0-3.2L19 9l-2.8 3Z' },
  { href: 'https://apps.apple.com/in/app/help-bharath/id6850120835', small: 'Download on the', big: 'App Store', icon: 'M16.4 12.7c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1.9-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3.1 2.5 1.2-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.7-1-2.7-4ZM14 5.4c.7-.8 1.1-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4Z' },
];

/** Links to both live store listings. */
export function StoreLinks({ dark = false, className = '' }: { dark?: boolean; className?: string }) {
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {LINKS.map((l) => (
        <a key={l.big} href={l.href} target="_blank" rel="noopener noreferrer"
          className={`inline-flex h-[52px] items-center gap-3 rounded-md border px-4 transition-colors ${dark ? 'border-white/20 hover:bg-white/10' : 'border-line-strong bg-white hover:bg-surface'}`} style={{ color: dark ? '#fff' : '#17140F' }}>
          <svg viewBox="0 0 24 24" className="h-6 w-6 flex-none" fill="currentColor" aria-hidden><path d={l.icon} /></svg>
          <span className="leading-tight"><span className="block text-xs opacity-75">{l.small}</span><span className="block text-[15px] font-semibold">{l.big}</span></span>
        </a>
      ))}
    </div>
  );
}
