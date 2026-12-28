import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronDownIcon,
  CheckIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'

export interface SelectOption {
  value: string
  label: string
  sublabel?: string
}

interface CustomSelectProps {
  label?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  searchable?: boolean
  clearable?: boolean
  disabled?: boolean
  className?: string
}

export function CustomSelect({
  label,
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  searchable = true,
  clearable = false,
  disabled = false,
  className = '',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)),
    )
  }, [options, search])

  useEffect(() => {
    if (!open) {
      setSearch('')
      return
    }
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    if (searchable) {
      setTimeout(() => searchInputRef.current?.focus(), 0)
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [open, searchable])

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="block text-xs font-medium text-gray-300 mb-1">
          {label}
        </label>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`w-full h-10 flex items-center justify-between gap-2 rounded-lg border px-3 text-sm text-left transition-colors ${
          open
            ? 'border-brand-orange ring-2 ring-brand-orange/35 bg-neutral-900'
            : 'border-white/15 bg-neutral-900 hover:border-white/25'
        } ${disabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span
          className={`truncate ${
            selected ? 'text-gray-100' : 'text-gray-400'
          }`}
        >
          {selected ? selected.label : placeholder}
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {clearable && value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation()
                onChange('')
                setOpen(false)
              }}
              className="rounded p-0.5 text-gray-400 hover:bg-white/10 hover:text-white"
              title="Limpiar selección"
            >
              <XMarkIcon className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDownIcon
            className={`h-4 w-4 text-gray-400 transition-transform ${
              open ? 'rotate-180 text-brand-orange' : ''
            }`}
          />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 rounded-xl border border-white/15 bg-neutral-900 shadow-2xl overflow-hidden">
          {searchable && options.length > 5 && (
            <div className="p-2 border-b border-white/10">
              <div className="relative">
                <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar..."
                  className="w-full h-9 rounded-lg border border-white/10 bg-neutral-950 pl-8 pr-3 text-xs text-gray-100 placeholder-gray-500 focus:border-brand-orange focus:outline-none"
                />
              </div>
            </div>
          )}

          <ul className="max-h-60 overflow-y-auto custom-scrollbar py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2.5 text-xs text-gray-400 text-center">
                Sin coincidencias
              </li>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value
                return (
                  <li key={opt.value || '__empty__'}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(opt.value)
                        setOpen(false)
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors ${
                        isSelected
                          ? 'bg-brand-orange/20 text-white font-medium'
                          : 'text-gray-200 hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="truncate text-[11px] text-gray-400">
                            {opt.sublabel}
                          </div>
                        )}
                      </div>
                      {isSelected && (
                        <CheckIcon className="h-4 w-4 shrink-0 text-brand-orange" />
                      )}
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
