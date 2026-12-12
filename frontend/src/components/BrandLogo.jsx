export default function BrandLogo({
  size = 'md',
  variant = 'default', // 'default' | 'sidebar' | 'overlay'
  subtitle = 'COMSATS Smart Portal',
  showText = true,
}) {
  const dims =
    size === 'lg'
      ? 'w-12 h-12'
      : size === 'sm'
      ? 'w-9 h-9'
      : 'w-10 h-10';

  const isSidebar = variant === 'sidebar' || variant === 'overlay';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`${dims} shrink-0 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
          isSidebar
            ? 'bg-white shadow-sm p-1.5 ring-1 ring-[#E3C49B]/40'
            : 'bg-[#F5F1ED] dark:bg-white/10 border border-[var(--border-subtle)] p-1.5 shadow-xs'
        }`}
      >
        <img
          src="/uniaxis-logo.svg"
          alt="UniAxis — COMSATS Smart Portal"
          className="w-full h-full object-contain"
        />
      </div>

      {showText && (
        <div className="leading-tight text-left">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-heading font-extrabold tracking-tight ${
                size === 'lg' ? 'text-xl' : 'text-[16px]'
              } ${isSidebar ? 'text-white' : 'text-[var(--text-primary)]'}`}
            >
              Uni
              <span
                className={
                  isSidebar
                    ? 'text-[#E3C49B]'
                    : 'text-[#7A62A8] dark:text-[#AF9AC9]'
                }
              >
                Axis
              </span>
            </span>
          </div>
          {subtitle && (
            <div
              className={`text-[11px] font-medium ${
                isSidebar ? 'text-white/85' : 'text-[var(--text-secondary)]'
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
