import { BrandMark, BrandName, HeroArt } from '@/components/ui/Shapes'

/** Split screen used by the sign-in and register pages. */
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden border-r-2 border-ink lg:block">
        <HeroArt className="absolute inset-0 border-0" />
        <div className="relative z-10 p-10">
          <div className="inline-flex items-center gap-3 border-2 border-ink bg-paper px-4 py-3 shadow-hard">
            <BrandMark size="lg" />
            <BrandName className="text-2xl" />
          </div>
        </div>
        <p className="absolute bottom-12 left-10 z-10 max-w-xs border-2 border-ink bg-paper px-4 py-3 text-lg font-bold uppercase leading-tight tracking-wide shadow-hard">
          Your files. Your drives. Your own cloud.
        </p>
      </div>

      <div className="flex items-center justify-center bg-dots px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BrandMark size="lg" />
            <BrandName className="text-2xl" />
          </div>
          <h1 className="text-4xl sm:text-5xl">{title}</h1>
          {subtitle && <p className="mt-3 text-base font-medium text-ink/70">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  )
}
