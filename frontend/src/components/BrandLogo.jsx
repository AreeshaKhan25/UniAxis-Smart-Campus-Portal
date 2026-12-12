export default function BrandLogo({
  size = 'md',
  variant = 'default', // 'default' | 'overlay'
  subtitle = 'COMSATS Abbottabad',
  showText = true,
}) {
  const dims =
    size === 'lg'
      ? 'w-11 h-11'
      : size === 'sm'
      ? 'w-9 h-9'
      : 'w-10 h-10';

  const isOverlay = variant === 'overlay';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${dims} shrink-0 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
          isOverlay
            ? 'bg-white shadow-sm p-1.5'
            : 'bg-[#F3EEFC] dark:bg-white/10 border border-[#E3D8F8] dark:border-white/15 p-1.5 shadow-2xs'
        }`}
      >
        <img
          src="/uniaxis-logo.svg"
          alt="UniAxis"
          className="w-full h-full object-contain"
        />
      </div>

      {showText && (
        <div className="leading-tight text-left">
          <div className="flex items-center gap-1">
            <span
              className={`font-heading font-extrabold tracking-tight ${
                size === 'lg' ? 'text-xl' : 'text-[16px]'
              } ${isOverlay ? 'text-white' : 'text-[var(--text-primary)]'}`}
            >
              Uni
              <span className={isOverlay ? 'text-[#8ECE7E]' : 'text-[#6F3BBD] dark:text-[#B589EE]'}>
                Axis
              </span>
            </span>
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#5BA642]" />
          </div>
          {subtitle && (
            <div
              className={`text-[11px] font-medium ${
                isOverlay ? 'text-white/80' : 'text-[var(--text-secondary)]'
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
