import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl tracking-[-0.02em] text-[#141413]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-sm text-[#696969]">{description}</p>
        ) : null}
      </div>
      {actions}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#d1cdc7] bg-[#fcfbfa] p-5 shadow-[0_20px_50px_-36px_rgba(20,20,19,0.28)]">
      <p className="eyebrow text-[#696969]">{label}</p>
      <p className="font-display mt-2 text-3xl tabular-nums tracking-[-0.02em] text-[#141413]">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-[#696969]">{hint}</p> : null}
    </div>
  );
}

export function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-[#d1cdc7] bg-[#fcfbfa] shadow-[0_20px_50px_-36px_rgba(20,20,19,0.28)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "good" | "warn" | "bad" | "accent";
}) {
  const tones = {
    neutral: "bg-[#f3f0ee] text-[#141413]",
    good: "bg-[#e8f3ec] text-[#1f6b3a]",
    warn: "bg-[#fff1e6] text-[#9a3a0a]",
    bad: "bg-[#fdecea] text-[#8a1f11]",
    accent: "bg-[#fde8de] text-[#cf4500]",
  };
  return (
    <span
      className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function DataTable({
  headers,
  children,
}: {
  headers: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-[#d1cdc7] text-[11px] font-bold tracking-[0.08em] text-[#696969] uppercase">
            {headers.map((h) => (
              <th key={h} className="px-4 py-3 font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_tr:hover]:bg-[#faf8f6]">{children}</tbody>
      </table>
    </div>
  );
}

export function SearchForm({
  placeholder,
  defaultValue,
}: {
  placeholder: string;
  defaultValue?: string;
}) {
  return (
    <form className="flex gap-2">
      <input
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="h-10 w-64 rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm text-[#141413] outline-none placeholder:text-[#696969] focus:border-[#141413]"
      />
      <button
        type="submit"
        className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
      >
        Search
      </button>
    </form>
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm text-[#696969]">{children}</span>;
}

export function FieldInput(props: React.ComponentProps<"input">) {
  return (
    <input
      {...props}
      className={cn(
        "mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm text-[#141413] outline-none focus:border-[#141413]",
        props.className,
      )}
    />
  );
}

export function FieldSelect(props: React.ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={cn(
        "mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm text-[#141413] outline-none focus:border-[#141413]",
        props.className,
      )}
    />
  );
}

export function PrimaryButton({
  children,
  className,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cn(
        "h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928] disabled:opacity-60",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function SignalButton({
  children,
  className,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cn(
        "h-10 rounded-xl bg-[#cf4500] px-4 text-sm font-medium text-white transition hover:bg-[#b33c00] disabled:opacity-60",
        className,
      )}
    >
      {children}
    </button>
  );
}
