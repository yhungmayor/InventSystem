# Mobile Optimisation Patterns for React Dashboard Applications

## Document Metadata

```
name: mobile-optimisation-patterns
description: Use when building or auditing any React web application that has a
  dashboard, admin panel, sidebar navigation, or data tables. Covers layout
  structure, navigation, tables, forms, and theme consistency for mobile-first
  responsive design. MUST be followed for every new project to avoid common
  mobile breakage patterns.
trigger: Building a dashboard, admin panel, sidebar, table, or any page that
  needs to work on both desktop and mobile
type: rigid
```

---

## 1. Why This Document Exists

These patterns were extracted directly from a production application where the
admin panel and dashboard were built without mobile in mind. The audit revealed
six categories of recurring failures, all of which caused the mobile experience
to be broken or jarring:

| Failure | Root Cause | Pattern Applied |
|---------|-----------|-----------------|
| Admin sidebar invisible on mobile | Fixed `aside` with no mobile variant | Mobile header + Sheet drawer |
| Main content hidden under sidebar | Hardcoded `ml-64` margin | Dynamic `marginLeft` via `useIsMobile` |
| 9-column table unusable on mobile | `min-w-[900px]` table, no card alternative | Card list on mobile, table on desktop |
| Dark bars in a light-themed panel | `bg-black text-white` on table headers | `bg-muted/50` + `text-muted-foreground` |
| Inputs appearing wrong colour | `bg-white` hardcoded, ignoring theme | `bg-background` CSS variable |
| Category rows overflowing on small screens | Flat `flex` row with too many items | `hidden sm:inline` / `hidden md:inline` for secondary columns |

---

## 2. Core Principle: Two Variants, One Component

The most important mental model for mobile optimisation is:

> **Never try to make one element work at all sizes by shrinking it.
> Instead, build two variants and show the right one.**

This is what every well-optimised component in this codebase does:

- **Navigation**: desktop `aside` vs. mobile `header` + `Sheet` drawer
- **Data tables**: desktop `<table>` vs. mobile card list
- **Metadata rows**: full inline on desktop, truncated/hidden on mobile
- **Button labels**: full text on `sm+`, icon-only or shortened on mobile

The CSS mechanism is always the same pair:

```tsx
// Desktop variant
<div className="hidden md:block">...</div>

// Mobile variant
<div className="md:hidden">...</div>
```

---

## 3. Layout: Dashboard / Admin Panel Structure

### 3.1 The Problem with a Simple Fixed Sidebar

The naive implementation of a sidebar layout looks like this:

```tsx
// ❌ WRONG — broken on mobile
<div className="flex min-h-screen">
  <aside className="fixed inset-y-0 left-0 w-64 ...">
    {/* nav */}
  </aside>
  <div className="ml-64 flex flex-1 flex-col">
    <main>...</main>
  </div>
</div>
```

On mobile this produces: sidebar overlaps all content, `ml-64` pushes main
content 256 px to the right leaving most of the screen empty, and the sidebar
itself is either invisible or blocks the page completely.

### 3.2 The Correct Pattern

Split the layout into three conditional pieces using `useIsMobile()`:

```tsx
export function DashboardLayout() {
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)

  return (
    <div className="dashboard-light flex min-h-screen">

      {/* 1. Mobile: fixed top header + Sheet drawer */}
      {isMobile && (
        <header className="fixed top-0 z-50 flex h-14 w-full items-center
          justify-between hairline-b bg-background/95 backdrop-blur-md px-4">
          <NavLink to={ROUTES.HOME}><Logo /></NavLink>
          <div className="flex items-center gap-1">
            {/* Optional: notification bell or other icons */}
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-none"
                  aria-label="Open menu">
                  <Menu className="h-5 w-5" strokeWidth={1.5} />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0 rounded-none">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <SidebarContent onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
          </div>
        </header>
      )}

      {/* 2. Desktop: fixed collapsible sidebar */}
      {!isMobile && (
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col
          hairline-r bg-background md:flex">
          <SidebarContent />
        </aside>
      )}

      {/* 3. Main content — margin and top-padding respond to device */}
      <div
        className="flex flex-1 flex-col pt-14 md:pt-0
          transition-[margin-left] duration-200"
        style={{ marginLeft: isMobile ? 0 : '16rem' }}
      >
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </main>
      </div>

    </div>
  )
}
```

### 3.3 Key Details

| Detail | Value | Reason |
|--------|-------|--------|
| Mobile header height | `h-14` (56 px) | Consistent with Shadcn Sheet trigger area |
| Top padding on content | `pt-14 md:pt-0` | Clears the fixed mobile header |
| Sidebar width | `w-64` / `16rem` | Matches Sheet width — always keep these in sync |
| Sheet side | `left` | Navigation drawers always open from the left |
| `SheetTitle` | `sr-only` | Required by Shadcn for accessibility |
| `backdrop-blur-md` on header | Yes | Prevents content bleed-through when scrolling |
| `onNavigate` callback | Passed to `SidebarContent` | Every nav link must close the sheet on click |

### 3.4 Collapsible Sidebar (Desktop Only)

If the sidebar is collapsible, the collapsed width changes but the mobile
behaviour does not change — mobile always uses the Sheet drawer regardless.

```tsx
const desktopMargin = sidebarCollapsed ? '4rem' : '16rem'

style={{ marginLeft: isMobile ? 0 : desktopMargin }}
```

```tsx
// Sidebar aside class changes width, not display
<aside className={cn(
  'fixed inset-y-0 left-0 z-40 hidden md:flex flex-col hairline-r bg-background
   transition-all duration-200 overflow-hidden',
  sidebarCollapsed ? 'w-16' : 'w-64'
)} />
```

---

## 4. The `useIsMobile` Hook

Every mobile-conditional piece of logic must use a shared, tested hook.
Do not use ad-hoc `window.innerWidth` checks or CSS-only breakpoint detection
when you need JS-level branching.

```ts
// hooks/useMediaQuery.ts
import { useCallback, useSyncExternalStore } from 'react'

export const useMediaQuery = (query: string): boolean => {
  const subscribe = useCallback((callback: () => void) => {
    const mql = window.matchMedia(query)
    mql.addEventListener('change', callback)
    return () => mql.removeEventListener('change', callback)
  }, [query])

  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query])
  const getServerSnapshot = useCallback(() => false, [])

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

// Preset breakpoints — mirror your Tailwind config
export const useIsMobile  = () => useMediaQuery('(max-width: 767px)')
export const useIsTablet  = () => useMediaQuery('(min-width: 768px) and (max-width: 1023px)')
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)')
```

**Rules:**
- `useSyncExternalStore` is the correct React 18 API — do not use `useState` +
  `useEffect` for this.
- `getServerSnapshot` returns `false` (not mobile) for SSR safety.
- Breakpoints must exactly match your Tailwind `md` breakpoint (`768px`).

---

## 5. Data Tables

### 5.1 The Problem

HTML `<table>` elements do not reflow on small screens. A table with many
columns must be given a `min-width` to avoid column crush:

```tsx
// This table scrolls horizontally but is nearly unusable on mobile
<div className="overflow-x-auto">
  <table className="w-full min-w-[900px]">...</table>
</div>
```

Horizontal scrolling on a data table is acceptable only as a last resort for
very wide data (e.g., financial grids). For standard CRUD tables, use the
two-variant pattern instead.

### 5.2 The Correct Pattern: Card List on Mobile, Table on Desktop

```tsx
{/* ── Mobile: stacked card list ─────────────────────── */}
<div className="md:hidden flex flex-col border border-black/10
  divide-y divide-black/10">
  {items.map((item) => (
    <div key={item.id} className="p-4 space-y-3">

      {/* Identity row */}
      <div className="flex items-center gap-3">
        <Avatar className="h-10 w-10 shrink-0 rounded-none">
          <AvatarFallback className="rounded-none bg-muted text-[10px]
            uppercase tracking-widest">
            {initials(item.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate font-sans text-sm font-medium">{item.name}</p>
          <p className="truncate font-sans text-xs text-muted-foreground">
            {item.subtitle}
          </p>
        </div>
        {/* Status indicator — always visible */}
        <StatusDot active={item.isActive} />
      </div>

      {/* Badges / tags */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{item.category}</Badge>
        <Badge active={item.isVerified}>{item.verificationStatus}</Badge>
      </div>

      {/* Secondary meta — condense into one line */}
      <p className="font-sans text-[10px] uppercase tracking-widest
        text-muted-foreground">
        Score {item.score} · {item.location ?? '—'} · {formatDate(item.createdAt)}
      </p>

      {/* Actions — wrap, never overflow */}
      <div className="flex flex-wrap gap-1.5">
        <Button variant="outline" size="sm" className="rounded-none text-[10px]
          uppercase tracking-widest">
          View
        </Button>
        <Button variant="outline" size="sm" className="rounded-none text-[10px]
          uppercase tracking-widest border-red-200 text-red-600 hover:bg-red-50">
          Delete
        </Button>
      </div>

    </div>
  ))}
</div>

{/* ── Desktop: full table ────────────────────────────── */}
<div className="hidden md:block overflow-x-auto border border-black/10">
  <table className="w-full font-sans text-sm">
    <thead>
      <tr className="border-b border-black/10 bg-muted/50">
        {COLUMNS.map((col) => (
          <th key={col} className="px-4 py-3 text-left text-[10px] uppercase
            tracking-widest text-muted-foreground font-normal">
            {col}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {items.map((item) => (
        <tr key={item.id} className="border-b border-black/10 last:border-b-0
          hover:bg-accent transition-colors">
          {/* ... table cells */}
        </tr>
      ))}
    </tbody>
  </table>
</div>
```

### 5.3 Table Header Colour Rule

**Never use `bg-black text-white` on table headers in a light-themed
dashboard.**

| ❌ Wrong | ✅ Correct |
|---------|-----------|
| `bg-black text-white` | `bg-muted/50` + `text-muted-foreground` on each `<th>` |
| `bg-neutral-900 text-white` | `bg-muted/50` + `text-muted-foreground` on each `<th>` |
| `bg-gray-800 text-white` | `bg-muted/50` + `text-muted-foreground` on each `<th>` |

Dark headers in a light panel look like a broken dark-mode bleed-through. They
are also inaccessible on themes where `bg-black` becomes very high contrast.

### 5.4 Responsive Column Hiding

For tables with many columns where a full card view is too expensive to build,
use Tailwind's responsive display utilities to progressively hide lower-priority
columns as the screen narrows:

```tsx
{/* Always visible */}
<th className="px-4 py-3 ...">Name</th>

{/* Hidden on mobile, visible from sm */}
<th className="hidden sm:table-cell px-4 py-3 ...">Email</th>

{/* Hidden below md */}
<th className="hidden md:table-cell px-4 py-3 ...">Created</th>

{/* Hidden below lg */}
<th className="hidden lg:table-cell px-4 py-3 ...">Full Detail</th>
```

Apply the same class to the corresponding `<td>` cells — always keep `<th>`
and `<td>` display states in sync.

When a column is hidden, surface its data in the expanded/detail view pattern:

```tsx
{/* Expandable row — shows hidden data at any screen size */}
{isExpanded && (
  <tr>
    <td colSpan={visibleColumnCount} className="px-4 py-4 bg-accent/30">
      <div className="sm:hidden space-y-1">
        <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
          Email
        </span>
        <p>{row.email}</p>
      </div>
      {/* other hidden fields */}
    </td>
  </tr>
)}
```

---

## 6. Colour and Theme Tokens

### 6.1 Never Use Raw Colour Classes in UI Components

Using raw Tailwind colour utilities inside components breaks theme switching,
dark mode, and any future rebrand:

| ❌ Avoid | ✅ Use Instead | Purpose |
|---------|--------------|---------|
| `bg-white` | `bg-background` | Page / card background |
| `bg-gray-50` | `bg-muted/50` or `bg-accent` | Subtle tinted background |
| `bg-neutral-100` | `bg-muted` | Avatar fallback, skeleton |
| `hover:bg-gray-50` | `hover:bg-accent` | Table row / list item hover |
| `hover:bg-neutral-50` | `hover:bg-accent` | Same |
| `text-black` (body) | `text-foreground` | Primary text |
| `text-gray-500` | `text-muted-foreground` | Secondary / label text |
| `border-gray-200` | `border-border` or `border-black/10` | Dividers |

### 6.2 Intentional Exceptions

Some uses of raw colour classes are intentional design decisions, not bugs:

- `bg-black text-white` on **active state buttons and pills** — intentional high-contrast
- `bg-black text-white` on **highlighted stat cards** (e.g. urgent count) — intentional
- `bg-red-600`, `bg-emerald-500` on **status indicators** — semantic colour, keep as-is
- `bg-amber-100 text-amber-800` on **warning badges** — semantic, keep as-is

The rule is: raw colours are fine for **semantic meaning** (danger, success,
warning). They are wrong for **structural surfaces** (backgrounds, hover states,
borders).

### 6.3 Input and Select Backgrounds

Every `<input>`, `<textarea>`, and `<select>` must use `bg-background`:

```tsx
// ❌
className="... bg-white ..."

// ✅
className="h-9 w-full rounded-none border border-black/10 bg-background
  px-3 font-sans text-sm placeholder:text-muted-foreground
  focus:outline-none focus:ring-1 focus:ring-black"
```

### 6.4 Modal / Dialog Backgrounds

Every custom modal backdrop must use theme variables:

```tsx
// ❌
<div className="... bg-white ...">...</div>

// ✅
<div className="... bg-background ...">...</div>
```

The `bg-black/40` semi-transparent overlay on the backdrop itself is fine
(it's applied over everything and doesn't need to theme-switch).

---

## 7. Navigation Lists and Sidebar Content

### 7.1 Sidebar Nav Link Pattern

Every nav link in a sidebar must:
1. Use `NavLink` with an `isActive` callback for active state styling
2. Call `onNavigate()` on click to close the mobile Sheet
3. Show a `title` attribute when collapsed (for tooltip on icon-only mode)

```tsx
<NavLink
  to={route.to}
  end={route.end}
  onClick={onNavigate}           // ← closes Sheet on mobile
  title={collapsed ? route.label : undefined}  // ← tooltip when icon-only
  className={({ isActive }) =>
    cn(
      'flex items-center rounded-none transition-colors',
      collapsed
        ? 'justify-center px-2 py-2.5'
        : 'justify-between px-3 py-2 font-sans text-xs uppercase tracking-widest',
      isActive
        ? 'bg-primary/10 text-primary'
        : 'text-muted-foreground hover:bg-accent hover:text-foreground'
    )
  }
>
  <span className="flex items-center gap-3">
    <Icon className="h-4 w-4" strokeWidth={1.5} />
    {!collapsed && route.label}
  </span>
</NavLink>
```

### 7.2 Bottom Actions (Sign Out, Back to Home)

Bottom actions in the sidebar follow the same pattern as nav links but use
`<button>` or `<NavLink>` with no chevron:

```tsx
{/* Back to main site */}
<NavLink
  to={ROUTES.HOME}
  onClick={onNavigate}
  className="flex items-center gap-3 rounded-none px-3 py-2 font-sans
    text-xs uppercase tracking-widest text-muted-foreground
    transition-colors hover:text-foreground"
>
  <Home className="h-4 w-4" strokeWidth={1.5} />
  Back to Home
</NavLink>

{/* Destructive action */}
<button
  onClick={() => { handleLogout(); onNavigate?.() }}
  className="flex w-full items-center gap-3 rounded-none px-3 py-2
    font-sans text-xs uppercase tracking-widest text-muted-foreground
    transition-colors hover:text-destructive"
>
  <LogOut className="h-4 w-4" strokeWidth={1.5} />
  Sign Out
</button>
```

Note: use `hover:text-destructive` not `hover:text-red-600` — so it respects
the theme's configured destructive colour.

---

## 8. Filter Bars and Form Controls

### 8.1 Stacking Filters on Mobile

Filter bars with multiple inputs/selects must stack vertically on mobile:

```tsx
{/* ❌ — all on one line, overflows on mobile */}
<div className="flex items-end gap-3">
  <input ... />
  <select ... />
  <select ... />
</div>

{/* ✅ — stacks on mobile, row on md+ */}
<div className="flex flex-col gap-3 md:flex-row md:items-end">
  <div className="flex-1">     {/* search input gets all remaining space */}
    <label ...>Search</label>
    <input ... />
  </div>
  <div>
    <label ...>Role</label>
    <select ... />
  </div>
  <div>
    <label ...>Status</label>
    <select ... />
  </div>
</div>
```

### 8.2 Tab / Filter Pills

Tab bars that may have many options must scroll horizontally rather than wrap
in unexpected ways:

```tsx
<div className="flex overflow-x-auto border border-black/10">
  {TABS.map((tab) => (
    <button
      key={tab.value}
      onClick={() => setActiveTab(tab.value)}
      className={cn(
        'relative flex flex-1 shrink-0 items-center justify-center
         border-r border-black/10 last:border-r-0 px-2 py-2.5
         font-sans text-[9px] font-bold uppercase tracking-[0.15em]
         transition-colors md:px-4 md:py-3',
        activeTab === tab.value
          ? 'bg-foreground text-background'
          : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
      )}
    >
      {tab.label}
    </button>
  ))}
</div>
```

Key classes: `overflow-x-auto` on the container, `shrink-0` on each button
so they don't compress below their minimum width.

---

## 9. List / Card Row Pattern

When not using a table at all (the preferred approach for most mobile-first
lists), use the flex card row pattern from the dashboard pages. This is the
canonical non-table list layout:

```tsx
<div className="flex flex-col border border-black/10 bg-background
  divide-y divide-black/10">
  {items.map((item) => (
    <div key={item.id} className="flex flex-col transition-colors hover:bg-accent">

      {/* Top row: thumbnail + core info */}
      <div className="flex">

        {/* Thumbnail — compact on mobile, larger on desktop */}
        <Link
          to={ROUTES.ITEM_DETAIL.replace(':id', item.id)}
          className="relative block w-14 shrink-0 overflow-hidden
            border-r border-black/10 bg-muted sm:w-32 md:w-48"
        >
          <img src={item.imageUrl} alt={item.title}
            className="absolute inset-0 h-full w-full object-cover" />
          {/* Aspect ratio spacer */}
          <div className="pb-[100%] sm:pb-0 sm:min-h-full" />
        </Link>

        {/* Content */}
        <div className="flex flex-1 flex-col justify-center gap-1 p-3
          min-w-0 sm:gap-2 sm:p-4 md:p-6 lg:p-8">

          {/* Primary label — always visible */}
          <p className="font-sans text-[9px] font-bold uppercase
            tracking-[0.15em] text-muted-foreground sm:text-[10px]">
            {item.category}
          </p>

          {/* Title */}
          <Link to={ROUTES.ITEM_DETAIL.replace(':id', item.id)}
            className="block font-sans text-sm font-black uppercase
              tracking-tighter text-foreground line-clamp-1 sm:text-xl
              sm:line-clamp-none hover:text-primary transition-colors">
            {item.title}
          </Link>

          {/* Description — hidden on mobile */}
          <p className="hidden line-clamp-2 font-sans text-sm
            text-muted-foreground sm:block">
            {item.description}
          </p>

          {/* Compact meta — visible on mobile only */}
          <span className="font-sans text-[9px] font-bold uppercase
            tracking-[0.1em] text-muted-foreground sm:hidden">
            {formatDate(item.createdAt)}
          </span>
        </div>
      </div>

      {/* Bottom row: meta + actions */}
      <div className="flex flex-col items-start gap-2 border-t
        border-black/10 px-3 py-2 sm:flex-row sm:items-center
        sm:justify-between sm:gap-4 sm:px-4 sm:py-3 md:px-6 lg:px-8">

        {/* Full meta — desktop only */}
        <span className="hidden font-sans text-[10px] font-bold uppercase
          tracking-[0.1em] text-muted-foreground sm:block">
          Created: {formatDate(item.createdAt)}
        </span>

        {/* Actions */}
        <div className="flex w-full items-center gap-1.5 sm:w-auto sm:gap-2">
          <Link to={ROUTES.ITEM_EDIT.replace(':id', item.id)}
            className="flex justify-center border border-black/10 bg-background
              px-3 py-1.5 font-sans text-[9px] font-bold uppercase
              tracking-[0.15em] text-blue-600 transition-colors
              hover:bg-blue-50 sm:px-4 sm:py-2">
            Edit
          </Link>
          <button
            className="flex justify-center border border-black/10 bg-background
              px-3 py-1.5 font-sans text-[9px] font-bold uppercase
              tracking-[0.15em] text-red-600 transition-colors
              hover:bg-red-50 sm:px-4 sm:py-2">
            {/* Text shortens on mobile */}
            <span className="hidden sm:inline">Delete</span>
            <span className="sm:hidden">Del</span>
          </button>
        </div>
      </div>

    </div>
  ))}
</div>
```

---

## 10. Responsive Text and Content Hiding

### 10.1 The Responsive Text Ladder

Use this ladder consistently for text sizing across breakpoints:

| Context | Mobile | Desktop |
|---------|--------|---------|
| Page label (eyebrow) | `text-[10px]` | `text-[10px]` (same) |
| Page heading | `text-2xl` or `text-3xl` | `text-5xl` or `text-7xl` |
| Card title | `text-sm` | `text-xl` |
| Badge / meta label | `text-[9px]` | `text-[10px]` |
| Body text | `text-sm` | `text-sm` (same) |
| Button label | `text-[9px]` or `text-xs` | `text-[10px]` or `text-xs` (same) |

### 10.2 Progressive Disclosure

Show less content on mobile; reveal progressively on larger screens:

```tsx
{/* Only show description on sm+ */}
<p className="hidden sm:block ...">Long description text</p>

{/* Show compact date inline on mobile, hide on sm+ */}
<span className="sm:hidden ...">12 Jan 2025</span>

{/* Full date label on desktop only */}
<span className="hidden sm:block ...">SYS_CREATE: 12 Jan 2025</span>

{/* Button: icon + short text on mobile, icon + full text on desktop */}
<button>
  <PlusIcon />
  <span className="hidden sm:inline">Create Listing</span>
  <span className="sm:hidden">New</span>
</button>
```

### 10.3 Long Text Truncation

All text that could overflow its container on mobile must be truncated:

```tsx
{/* ❌ — can overflow on mobile */}
<p className="font-medium">{user.displayName}</p>

{/* ✅ — safe on any width */}
<p className="truncate font-medium min-w-0">{user.displayName}</p>
```

Always add `min-w-0` to the flex child that contains truncated text, or
truncation will not work inside flex containers.

---

## 11. Spacing and Padding

### 11.1 Page-Level Padding

Every dashboard page must use responsive padding:

```tsx
{/* ❌ — same padding at all sizes */}
<div className="p-8">...</div>

{/* ✅ — compact on mobile, generous on desktop */}
<div className="p-4 md:p-8">...</div>
```

Or using a container pattern:

```tsx
<div className="container mx-auto px-4 py-6 md:py-12 lg:px-12">
  ...
</div>
```

### 11.2 Gap and Spacing Adjustments

```tsx
{/* Tighter on mobile, looser on desktop */}
<div className="grid gap-3 md:gap-4 md:grid-cols-2">...</div>

<div className="mb-5 md:mb-8">...</div>

<div className="flex gap-1.5 sm:gap-2">...</div>
```

---

## 12. Secondary / Detail Content: The Settings / Admin Panel Pattern

For settings or admin pages that show structured data in rows (categories,
postcodes, permissions), use the flex row with progressive column hiding:

```tsx
<div className="border border-black/10">
  {rows.map((row) => (
    <div key={row.id}
      className="flex items-center gap-2 px-4 py-3 border-b
        border-black/10 last:border-b-0 hover:bg-accent transition-colors">

      {/* Primary — always visible, takes remaining space */}
      <span className="flex-1 font-sans text-sm font-medium
        min-w-0 truncate">
        {row.name}
      </span>

      {/* Secondary — visible from sm */}
      <span className="hidden sm:inline font-mono text-xs
        text-muted-foreground">
        {row.slug}
      </span>

      {/* Tertiary — visible from md */}
      <span className="hidden md:inline font-sans text-xs
        text-muted-foreground">
        {row.icon || '—'}
      </span>

      {/* Actions — always visible, always shrink-0 */}
      <button className="shrink-0 ...">Toggle</button>
      <button className="shrink-0 ...">Edit</button>

    </div>
  ))}
</div>
```

Rule: every action button in a settings row must have `shrink-0` so it never
gets crushed as the viewport narrows.

---

## 13. Empty States

Empty states must work on mobile too — avoid fixed heights, centre vertically
with flex, and use responsive padding:

```tsx
<div className="flex flex-col items-center justify-center gap-4 py-12
  text-center border border-dashed border-black/20 bg-muted/30
  sm:gap-6 sm:py-24">

  {/* Icon container */}
  <div className="flex h-16 w-16 items-center justify-center
    border border-black/10 bg-background shadow-sm">
    <SomeIcon className="h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
  </div>

  {/* Message */}
  <div>
    <p className="font-sans text-lg font-black uppercase tracking-tight
      text-foreground">
      NO ITEMS FOUND
    </p>
    <p className="mt-2 font-sans text-[10px] uppercase font-bold
      tracking-[0.2em] text-muted-foreground">
      Description of the empty state.
    </p>
  </div>

  {/* Optional CTA */}
  <button className="mt-2 flex items-center justify-center gap-2
    border border-black/10 bg-background px-6 py-3 font-sans
    text-[10px] uppercase font-bold tracking-[0.2em] text-muted-foreground
    transition-colors hover:bg-accent hover:text-foreground">
    <PlusIcon className="h-3.5 w-3.5" strokeWidth={2} />
    Create Item
  </button>

</div>
```

---

## 14. Checklist Before Shipping Any New Page

Run through this checklist for every new page before considering it done:

### Layout
- [ ] Page is wrapped in a layout with correct sidebar/header for mobile
- [ ] Content has `p-4 md:p-8` (or equivalent responsive) padding
- [ ] No hardcoded `ml-{n}` margin that would break on mobile

### Navigation
- [ ] All nav links call `onNavigate()` to close the Sheet on mobile
- [ ] Logo in mobile header links to the correct route
- [ ] Mobile header height is `h-14`, content has `pt-14 md:pt-0`

### Tables
- [ ] Tables wider than ~4 columns have a mobile card list alternative
- [ ] Table headers use `bg-muted/50` and `text-muted-foreground`
- [ ] Table row hover uses `hover:bg-accent`
- [ ] Low-priority columns have `hidden sm:table-cell` / `hidden md:table-cell`

### Colour
- [ ] No `bg-white`, `bg-gray-50`, `bg-neutral-50` on structural surfaces
- [ ] No `bg-black text-white` on table headers or structural containers
- [ ] All inputs/selects/textareas use `bg-background`
- [ ] All modals/dialogs use `bg-background` for their panel surface
- [ ] Hover states use `hover:bg-accent` not `hover:bg-gray-*`

### Text and Content
- [ ] Long strings in flex containers have `truncate` + `min-w-0`
- [ ] Secondary content (descriptions, dates) uses `hidden sm:block`
- [ ] Button labels shorten or icon-only on mobile where appropriate

### Forms and Filters
- [ ] Filter bar stacks with `flex flex-col md:flex-row`
- [ ] Tab bars use `overflow-x-auto` with `shrink-0` on each tab
- [ ] All action buttons in rows use `shrink-0`

### Empty States
- [ ] Empty state uses `py-12 sm:py-24` (not fixed height)
- [ ] Empty state centres with flex column, not absolute positioning

---

## 15. Anti-Patterns Reference

A quick lookup for common mistakes and their fixes:

| Anti-Pattern | Fix |
|-------------|-----|
| `fixed inset-y-0 left-0 w-64` with no mobile handling | Add mobile header + Sheet; conditionally render with `isMobile` |
| `ml-64` hardcoded on main content | `style={{ marginLeft: isMobile ? 0 : '16rem' }}` |
| `bg-black text-white` on `<thead>` | `bg-muted/50` + `text-muted-foreground` per `<th>` |
| `bg-white` in inputs, modals, cards | `bg-background` |
| `hover:bg-gray-50` on interactive rows | `hover:bg-accent` |
| `<table>` with 6+ columns, no mobile variant | Add `md:hidden` card list, `hidden md:block` table |
| Flex row with many items, no `shrink-0` on buttons | Add `shrink-0` to every action button |
| Text without `truncate` in a flex child | Add `truncate min-w-0` |
| `flex` filter bar with no responsive stacking | `flex flex-col md:flex-row` |
| Tab bar with no overflow handling | `overflow-x-auto` on container, `shrink-0` on tabs |
| `py-24` empty state on mobile | `py-12 sm:py-24` |
| Sidebar nav links that don't close the drawer | Pass `onNavigate` prop, call on every link click |
| `hover:text-red-600` for destructive actions | `hover:text-destructive` |
| Fixed pixel padding `p-8` on all screens | `p-4 md:p-8` |
| Description text always visible | `hidden sm:block` on description |
