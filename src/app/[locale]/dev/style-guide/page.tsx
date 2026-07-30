export default function StyleGuidePage() {
  return (
    <div className="max-w-4xl mx-auto p-8 space-y-12">
      <h1 className="text-3xl font-bold text-primary">LNKADEMY Design System</h1>
      <p className="text-text-muted">Internal style guide for the development team.</p>

      {/* Colors */}
      <section>
        <h2 className="text-2xl font-semibold text-text mb-4">Colors</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <ColorSwatch name="Primary" color="bg-primary" text="text-white" hex="#1a3a8f" />
          <ColorSwatch name="Primary Light" color="bg-primary-light" text="text-white" hex="#2548a8" />
          <ColorSwatch name="Primary Dark" color="bg-primary-dark" text="text-white" hex="#0f2a6e" />
          <ColorSwatch name="Accent" color="bg-accent" text="text-text" hex="#2dd4bf" />
          <ColorSwatch name="Accent Light" color="bg-accent-light" text="text-text" hex="#5eead4" />
          <ColorSwatch name="Hot" color="bg-hot" text="text-white" hex="#f97316" />
          <ColorSwatch name="Secondary" color="bg-secondary" text="text-text" hex="#eab308" />
          <ColorSwatch name="Success" color="bg-success" text="text-white" hex="#22c55e" />
          <ColorSwatch name="Error" color="bg-error" text="text-white" hex="#ef4444" />
          <ColorSwatch name="Warning" color="bg-warning" text="text-white" hex="#f59e0b" />
          <ColorSwatch name="Surface" color="bg-surface" text="text-text" hex="#ffffff" border />
          <ColorSwatch name="Surface Alt" color="bg-surface-alt" text="text-text" hex="#f8fafc" border />
        </div>
      </section>

      {/* Typography */}
      <section>
        <h2 className="text-2xl font-semibold text-text mb-4">Typography</h2>
        <div className="space-y-4">
          <div>
            <h1 className="text-4xl font-bold text-text">Heading 1</h1>
            <code className="text-sm text-text-muted">text-4xl font-bold</code>
          </div>
          <div>
            <h2 className="text-3xl font-semibold text-text">Heading 2</h2>
            <code className="text-sm text-text-muted">text-3xl font-semibold</code>
          </div>
          <div>
            <h3 className="text-2xl font-medium text-text">Heading 3</h3>
            <code className="text-sm text-text-muted">text-2xl font-medium</code>
          </div>
          <div>
            <p className="text-base text-text">Body text - The quick brown fox jumps over the lazy dog.</p>
            <code className="text-sm text-text-muted">text-base</code>
          </div>
          <div>
            <p className="text-sm text-text-muted">Small text - Used for captions and labels.</p>
            <code className="text-sm text-text-muted">text-sm text-text-muted</code>
          </div>
        </div>
      </section>

      {/* Buttons */}
      <section>
        <h2 className="text-2xl font-semibold text-text mb-4">Buttons</h2>
        <div className="flex flex-wrap gap-4">
          <button className="px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary-light transition-colors">
            Primary
          </button>
          <button className="px-4 py-2 bg-accent text-text rounded-lg font-medium hover:bg-accent-light transition-colors">
            Accent
          </button>
          <button className="px-4 py-2 bg-hot text-white rounded-lg font-medium hover:opacity-90 transition-colors">
            Hot/Trending
          </button>
          <button className="px-4 py-2 border border-border text-text rounded-lg font-medium hover:bg-surface-muted transition-colors">
            Outline
          </button>
          <button className="px-4 py-2 bg-error text-white rounded-lg font-medium hover:opacity-90 transition-colors">
            Error/Danger
          </button>
          <button className="px-4 py-2 bg-success text-white rounded-lg font-medium hover:opacity-90 transition-colors">
            Success
          </button>
        </div>
      </section>

      {/* Cards */}
      <section>
        <h2 className="text-2xl font-semibold text-text mb-4">Cards</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-surface border border-border rounded-xl">
            <h3 className="font-medium text-text">Card Title</h3>
            <p className="text-sm text-text-muted mt-1">Card description with some details.</p>
          </div>
          <div className="p-4 bg-surface border border-border rounded-xl shadow-sm">
            <h3 className="font-medium text-text">Elevated Card</h3>
            <p className="text-sm text-text-muted mt-1">Card with shadow for emphasis.</p>
          </div>
          <div className="p-4 bg-primary text-white rounded-xl">
            <h3 className="font-medium">Primary Card</h3>
            <p className="text-sm opacity-90 mt-1">Card with primary background.</p>
          </div>
        </div>
      </section>

      {/* Badges */}
      <section>
        <h2 className="text-2xl font-semibold text-text mb-4">Badges</h2>
        <div className="flex flex-wrap gap-2">
          <span className="px-2 py-1 bg-primary/10 text-primary text-xs font-medium rounded-full">Primary</span>
          <span className="px-2 py-1 bg-accent/10 text-accent-dark text-xs font-medium rounded-full">Accent</span>
          <span className="px-2 py-1 bg-hot/10 text-hot text-xs font-medium rounded-full">Trending</span>
          <span className="px-2 py-1 bg-success/10 text-success text-xs font-medium rounded-full">Success</span>
          <span className="px-2 py-1 bg-error/10 text-error text-xs font-medium rounded-full">Error</span>
          <span className="px-2 py-1 bg-secondary/10 text-secondary text-xs font-medium rounded-full">Secondary</span>
        </div>
      </section>

      {/* Spacing */}
      <section>
        <h2 className="text-2xl font-semibold text-text mb-4">Spacing & Layout</h2>
        <div className="space-y-2 text-sm text-text-muted">
          <p><code>max-w-7xl</code> — Main content container (1280px)</p>
          <p><code>max-w-4xl</code> — Narrow content (896px)</p>
          <p><code>max-w-md</code> — Forms and modals (448px)</p>
          <p><code>gap-4</code> — Standard grid gap (16px)</p>
          <p><code>p-4</code> — Standard card padding (16px)</p>
          <p><code>p-8</code> — Large section padding (32px)</p>
        </div>
      </section>
    </div>
  );
}

function ColorSwatch({
  name,
  color,
  text,
  hex,
  border,
}: {
  name: string;
  color: string;
  text: string;
  hex: string;
  border?: boolean;
}) {
  return (
    <div className={`rounded-lg overflow-hidden ${border ? "border border-border" : ""}`}>
      <div className={`h-16 ${color}`} />
      <div className="p-2 bg-surface">
        <p className={`text-xs font-medium ${text}`}>{name}</p>
        <p className="text-xs text-text-muted font-mono">{hex}</p>
      </div>
    </div>
  );
}
