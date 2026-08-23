"use client";

interface EdTechSpinnerProps {
  size?: "sm" | "md" | "lg";
  text?: string;
  fullScreen?: boolean;
  inline?: boolean;
}

const SIZES = {
  sm: { ring: "w-8 h-8", icon: "w-4 h-4", text: "text-xs" },
  md: { ring: "w-12 h-12", icon: "w-6 h-6", text: "text-sm" },
  lg: { ring: "w-16 h-16", icon: "w-8 h-8", text: "text-base" },
};

export function EdTechSpinner({
  size = "md",
  text,
  fullScreen = false,
  inline = false,
}: EdTechSpinnerProps) {
  const s = SIZES[size];

  const spinner = (
    <div className="flex flex-col items-center gap-3">
      <div className={`${s.ring} relative`}>
        <div className="absolute inset-0 rounded-full border-2 border-primary/20" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary animate-spin" />
        <div
          className="absolute inset-1.5 rounded-full border-2 border-transparent border-b-accent animate-spin"
          style={{
            animationDirection: "reverse",
            animationDuration: "1.5s",
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            className={s.icon}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"
              className="fill-primary text-primary"
            />
          </svg>
        </div>
      </div>
      {text && (
        <p className={`${s.text} text-text-muted font-medium animate-pulse`}>
          {text}
        </p>
      )}
    </div>
  );

  if (inline) {
    return (
      <span className="inline-flex items-center gap-2">
        <span className={`${s.ring} relative inline-flex shrink-0`}>
          <span className="absolute inset-0 rounded-full border-2 border-primary/20" />
          <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary animate-spin" />
          <span
            className="absolute inset-1.5 rounded-full border-2 border-transparent border-b-accent animate-spin"
            style={{
              animationDirection: "reverse",
              animationDuration: "1.5s",
            }}
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <svg
              className={s.icon}
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"
                className="fill-primary text-primary"
              />
            </svg>
          </span>
        </span>
        {text && (
          <span className={`${s.text} text-text-muted font-medium`}>
            {text}
          </span>
        )}
      </span>
    );
  }

  if (fullScreen) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        {spinner}
      </div>
    );
  }

  return spinner;
}
