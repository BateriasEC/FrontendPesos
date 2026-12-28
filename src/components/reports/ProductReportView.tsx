import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../services/api'
import { Modal } from '../Modal'
import { Pagination } from '../Pagination'
import { CheckboxField, CustomSelect, TextField, useToast } from '../ui'

interface FilterOptionFamily {
  id: string
  codigo: string
  nombre: string
}

interface FilterOptionProduct {
  id: string
  codigo: string
  nombre: string
  familiaId: string | null
}

interface FilterOptionTurno {
  id: string
  codigo: string
  nombre: string
  horaInicio: string
  horaFin: string
}

interface FilterOptionUser {
  id: string
  username: string
  fullName: string
  role?: { codigo: string; nombre: string }
}

interface ProductReportItem {
  productId: string
  productCodigo: string
  productNombre: string
  familiaId: string | null
  familiaCodigo: string | null
  familiaNombre: string
  cantidadRegistros: number
  pesoBrutoTotal: number
  pesoNetoTotal: number
  pesoDespachoTotal: number
  palletsDespachados: number
  palletsPendientes: number
  comparativo: {
    cantidadRegistrosAnterior: number
    pesoBrutoAnterior: number
    pesoNetoAnterior: number
    diferenciaRegistros: number
    diferenciaPesoBruto: number
    diferenciaPesoNeto: number
    variacionPorcentajeBruto: number | null
    variacionPorcentajeNeto: number | null
  } | null
}

interface FamilySubtotalItem {
  familiaId: string | null
  familiaCodigo: string | null
  familiaNombre: string
  cantidadProductos: number
  cantidadRegistros: number
  pesoBrutoTotal: number
  pesoNetoTotal: number
  pesoDespachoTotal: number
  comparativo: {
    pesoBrutoAnterior: number
    diferenciaPesoBruto: number
    variacionPorcentajeBruto: number | null
  } | null
}

interface ProductReportData {
  periodo: { from: string; to: string }
  comparativoActivo: boolean
  periodoComparacion: { from: string; to: string } | null
  totales: {
    cantidadProductos: number
    cantidadRegistros: number
    pesoBrutoTotal: number
    pesoNetoTotal: number
    pesoDespachoTotal: number
    palletsDespachados: number
    palletsPendientes: number
  }
  totalesComparativo: {
    cantidadRegistrosAnterior: number
    pesoBrutoAnterior: number
    pesoNetoAnterior: number
    diferenciaRegistros: number
    diferenciaPesoBruto: number
    diferenciaPesoNeto: number
    variacionPorcentajeBruto: number | null
    variacionPorcentajeNeto: number | null
  } | null
  porFamilia: FamilySubtotalItem[]
  productos: ProductReportItem[]
  generadoAt: string
}

interface DetailRow {
  palletId: string
  codigo: string
  createdAt: string
  pesoTotal: number
  pesoPalletAplicado: number | null
  pesoNeto: number
  descargado: boolean
  pesoDescarga: number | null
  placa: string
  tipoOperacion: string
  usuarioNombre: string
}

interface FilterState {
  from: string
  to: string
  compare: boolean
  compareFrom: string
  compareTo: string
  familiaId: string
  productId: string
  turnoId: string
  userId: string
}

function defaultMonthRange(): { from: string; to: string } {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return { from: `${y}-${m}-01`, to: `${y}-${m}-${d}` }
}

function createInitialFilters(): FilterState {
  const { from, to } = defaultMonthRange()
  return {
    from,
    to,
    compare: false,
    compareFrom: '',
    compareTo: '',
    familiaId: '',
    productId: '',
    turnoId: '',
    userId: '',
  }
}

function formatKg(value: number | null | undefined) {
  if (value == null) return '0,00 kg'
  return `${Number(value).toLocaleString('es-EC', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} kg`
}

function formatSignedKg(value: number) {
  const sign = value > 0 ? '+' : ''
  return `${sign}${formatKg(value)}`
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat('es-EC', {
    timeZone: 'America/Guayaquil',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso))
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export function ProductReportView() {
  const navigate = useNavigate()
  const toast = useToast()
  const [draft, setDraft] = useState<FilterState>(() => createInitialFilters())
  const [applied, setApplied] = useState<FilterState>(() => createInitialFilters())
  const [validationError, setValidationError] = useState<string | null>(null)

  const [familias, setFamilias] = useState<FilterOptionFamily[]>([])
  const [productos, setProductos] = useState<FilterOptionProduct[]>([])
  const [turnos, setTurnos] = useState<FilterOptionTurno[]>([])
  const [usuarios, setUsuarios] = useState<FilterOptionUser[]>([])

  const [report, setReport] = useState<ProductReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState<'excel' | 'pdf' | null>(null)

  // Modal de detalle por producto
  const [detailProduct, setDetailProduct] = useState<ProductReportItem | null>(null)
  const [detailRows, setDetailRows] = useState<DetailRow[]>([])
  const [detailPage, setDetailPage] = useState(1)
  const [detailTotal, setDetailTotal] = useState(0)
  const [detailLoading, setDetailLoading] = useState(false)
  const detailPageSize = 10

  // Cargar catálogos para filtros
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await api.get('/reportes/productos/filtros')
        const payload = res.data?.data ?? res.data
        if (!active) return
        setFamilias(payload?.familias ?? [])
        setProductos(payload?.productos ?? [])
        setTurnos(payload?.turnos ?? [])
        setUsuarios(payload?.usuarios ?? [])
      } catch (err) {
        console.error('Error cargando opciones de filtro F1:', err)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const filteredProductOptions = useMemo(() => {
    if (!draft.familiaId) return productos
    return productos.filter((p) => p.familiaId === draft.familiaId)
  }, [productos, draft.familiaId])

  const buildQueryParams = (f: FilterState) => ({
    from: f.from || undefined,
    to: f.to || undefined,
    compare: f.compare ? 'true' : undefined,
    compareFrom: f.compare ? f.compareFrom : undefined,
    compareTo: f.compare ? f.compareTo : undefined,
    familiaId: f.familiaId || undefined,
    productId: f.productId || undefined,
    turnoId: f.turnoId || undefined,
    userId: f.userId || undefined,
  })

  const fetchReport = useCallback(async (f: FilterState) => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get('/reportes/productos', {
        params: buildQueryParams(f),
      })
      const payload = res.data?.data ?? res.data
      setReport(payload)
    } catch (err: any) {
      setError(err?.message || 'Error al cargar el reporte por producto')
      setReport(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchReport(applied)
  }, [applied, fetchReport])

  const validateFilters = (f: FilterState): string | null => {
    if (!f.from || !f.to) {
      return 'Debes indicar fecha de inicio y fecha fin del Período 1.'
    }
    if (f.from > f.to) {
      return 'La fecha de inicio del Período 1 no puede ser mayor que la fecha fin.'
    }
    if (f.compare) {
      if (!f.compareFrom || !f.compareTo) {
        return 'Al activar "Comparar períodos", ambas fechas del Período 2 son obligatorias.'
      }
      if (f.compareFrom > f.compareTo) {
        return 'La fecha de inicio del Período 2 no puede ser mayor que la fecha fin.'
      }
    }
    return null
  }

  const handleApply = () => {
    const err = validateFilters(draft)
    if (err) {
      setValidationError(err)
      return
    }
    setValidationError(null)
    setApplied({ ...draft })
  }

  const handleClear = () => {
    const reset = createInitialFilters()
    setValidationError(null)
    setDraft(reset)
    setApplied(reset)
  }

  const handleExport = async (kind: 'excel' | 'pdf') => {
    const err = validateFilters(applied)
    if (err) {
      setValidationError(err)
      return
    }
    setDownloading(kind)
    try {
      const res = await api.get(`/reportes/productos/export/${kind}`, {
        responseType: 'blob',
        params: buildQueryParams(applied),
      })
      const ext = kind === 'pdf' ? 'pdf' : 'xlsx'
      downloadBlob(
        res.data,
        `reporte_productos_${applied.from}_${applied.to}.${ext}`,
      )
      toast.success(
        kind === 'pdf'
          ? 'PDF descargado correctamente.'
          : 'Excel descargado correctamente.',
      )
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo exportar el reporte.')
    } finally {
      setDownloading(null)
    }
  }

  // Cargar detalle paginado cuando se abre el modal de un producto
  useEffect(() => {
    if (!detailProduct) return
    let active = true
    setDetailLoading(true)
    ;(async () => {
      try {
        const res = await api.get(
          `/reportes/productos/${detailProduct.productId}/detalle`,
          {
            params: {
              from: applied.from,
              to: applied.to,
              turnoId: applied.turnoId || undefined,
              userId: applied.userId || undefined,
              page: detailPage,
              limit: detailPageSize,
            },
          },
        )
        const payload = res.data?.data ?? res.data
        if (!active) return
        setDetailRows(payload?.data ?? [])
        setDetailTotal(payload?.pagination?.total ?? 0)
      } catch (e) {
        console.error('Error cargando detalle de producto:', e)
        if (active) {
          setDetailRows([])
          setDetailTotal(0)
        }
      } finally {
        if (active) setDetailLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [detailProduct, detailPage, applied])

  const openDetail = (item: ProductReportItem) => {
    setDetailPage(1)
    setDetailProduct(item)
  }

  return (
    <div className="space-y-6">
      {/* Barra de acciones exportación */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-100">
            Reporte de Pesajes por Producto
          </h2>
          <p className="text-xs text-gray-400">
            Agrupación, subtotales y comparativo de pesajes por producto y familia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => void fetchReport(applied)}
            disabled={loading}
          >
            Actualizar
          </button>
          <button
            className="btn btn-sm bg-emerald-600/80 hover:bg-emerald-600 text-white"
            onClick={() => void handleExport('excel')}
            disabled={downloading !== null || loading}
          >
            {downloading === 'excel' ? 'Exportando...' : 'Exportar Excel'}
          </button>
          <button
            className="btn btn-sm bg-red-600/80 hover:bg-red-600 text-white"
            onClick={() => void handleExport('pdf')}
            disabled={downloading !== null || loading}
          >
            {downloading === 'pdf' ? 'Exportando...' : 'Exportar PDF'}
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="rounded-xl border border-white/10 bg-neutral-900/70 p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <CustomSelect
            label="Familia de producto"
            value={draft.familiaId}
            clearable
            placeholder="Todas las familias"
            onChange={(nextFamiliaId) =>
              setDraft((prev) => ({
                ...prev,
                familiaId: nextFamiliaId,
                productId: '',
              }))
            }
            options={[
              { value: '', label: 'Todas las familias' },
              ...familias.map((f) => ({
                value: f.id,
                label: f.nombre,
                sublabel: f.codigo,
              })),
            ]}
          />

          <CustomSelect
            label="Producto"
            value={draft.productId}
            clearable
            placeholder="Todos los productos"
            onChange={(val) =>
              setDraft((prev) => ({ ...prev, productId: val }))
            }
            options={[
              { value: '', label: 'Todos los productos' },
              ...filteredProductOptions.map((p) => ({
                value: p.id,
                label: p.nombre,
                sublabel: p.codigo,
              })),
            ]}
          />

          <CustomSelect
            label="Turno"
            value={draft.turnoId}
            clearable
            searchable={false}
            placeholder="Todos los turnos"
            onChange={(val) =>
              setDraft((prev) => ({ ...prev, turnoId: val }))
            }
            options={[
              { value: '', label: 'Todos los turnos' },
              ...turnos.map((t) => ({
                value: t.id,
                label: t.nombre,
                sublabel: `${t.horaInicio}–${t.horaFin}`,
              })),
            ]}
          />

          <CustomSelect
            label="Usuario"
            value={draft.userId}
            clearable
            placeholder="Todos los usuarios"
            onChange={(val) => setDraft((prev) => ({ ...prev, userId: val }))}
            options={[
              { value: '', label: 'Todos los usuarios' },
              ...usuarios.map((u) => ({
                value: u.id,
                label: u.fullName,
                sublabel: u.username,
              })),
            ]}
          />
        </div>

        {/* Rangos de fechas + comparativo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end pt-2 border-t border-white/10">
          <div className="lg:col-span-2">
            <TextField
              label="Período 1 — Desde *"
              type="date"
              value={draft.from}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, from: e.target.value }))
              }
            />
          </div>

          <div className="lg:col-span-2">
            <TextField
              label="Período 1 — Hasta *"
              type="date"
              value={draft.to}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, to: e.target.value }))
              }
            />
          </div>

          <div className="lg:col-span-2 flex items-center h-10">
            <CheckboxField
              label="Comparar períodos"
              checked={draft.compare}
              onChange={(checked) =>
                setDraft((prev) => ({
                  ...prev,
                  compare: checked,
                  ...(checked ? {} : { compareFrom: '', compareTo: '' }),
                }))
              }
            />
          </div>

          {draft.compare && (
            <>
              <div className="lg:col-span-2">
                <TextField
                  label="Período 2 — Desde *"
                  labelClassName="text-amber-300"
                  type="date"
                  value={draft.compareFrom}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      compareFrom: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="lg:col-span-2">
                <TextField
                  label="Período 2 — Hasta *"
                  labelClassName="text-amber-300"
                  type="date"
                  value={draft.compareTo}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, compareTo: e.target.value }))
                  }
                />
              </div>
            </>
          )}

          <div
            className={`${
              draft.compare ? 'lg:col-span-2' : 'lg:col-span-6'
            } flex justify-end gap-2`}
          >
            <button onClick={handleClear} className="btn btn-ghost btn-sm">
              Limpiar
            </button>
            <button onClick={handleApply} className="btn btn-primary btn-sm">
              Aplicar filtros
            </button>
          </div>
        </div>

        {validationError && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {validationError}
          </div>
        )}
      </div>

      {/* Contenido del reporte */}
      {loading ? (
        <div className="py-16 text-center text-gray-400">
          Calculando reporte por producto...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      ) : report ? (
        <>
          {/* Tarjetas KPI resumen */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-white/10 bg-neutral-900/70 p-4">
              <p className="text-xs uppercase text-gray-400">
                Productos con registros
              </p>
              <p className="mt-1 text-2xl font-bold text-white">
                {report.totales.cantidadProductos}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-neutral-900/70 p-4">
              <p className="text-xs uppercase text-gray-400">
                Cantidad de pesajes
              </p>
              <p className="mt-1 text-2xl font-bold text-white">
                {report.totales.cantidadRegistros}
              </p>
              {report.comparativoActivo && report.totalesComparativo && (
                <p className="mt-1 text-xs text-gray-400">
                  Período 2: {report.totalesComparativo.cantidadRegistrosAnterior} (
                  {report.totalesComparativo.diferenciaRegistros >= 0 ? '+' : ''}
                  {report.totalesComparativo.diferenciaRegistros})
                </p>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-neutral-900/70 p-4">
              <p className="text-xs uppercase text-gray-400">Peso Bruto Total</p>
              <p className="mt-1 text-2xl font-bold text-white">
                {formatKg(report.totales.pesoBrutoTotal)}
              </p>
              {report.comparativoActivo && report.totalesComparativo && (
                <p
                  className={`mt-1 text-xs font-medium ${
                    report.totalesComparativo.diferenciaPesoBruto >= 0
                      ? 'text-emerald-400'
                      : 'text-red-400'
                  }`}
                >
                  {formatSignedKg(report.totalesComparativo.diferenciaPesoBruto)} (
                  {report.totalesComparativo.diferenciaPesoBruto >= 0 ? '+' : ''}
                  {report.totalesComparativo.variacionPorcentajeBruto ?? 0}%)
                </p>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-neutral-900/70 p-4">
              <p className="text-xs uppercase text-gray-400">Peso Neto Total</p>
              <p className="mt-1 text-2xl font-bold text-emerald-300">
                {formatKg(report.totales.pesoNetoTotal)}
              </p>
              {report.comparativoActivo && report.totalesComparativo && (
                <p
                  className={`mt-1 text-xs font-medium ${
                    report.totalesComparativo.diferenciaPesoNeto >= 0
                      ? 'text-emerald-400'
                      : 'text-red-400'
                  }`}
                >
                  {formatSignedKg(report.totalesComparativo.diferenciaPesoNeto)} (
                  {report.totalesComparativo.diferenciaPesoNeto >= 0 ? '+' : ''}
                  {report.totalesComparativo.variacionPorcentajeNeto ?? 0}%)
                </p>
              )}
            </div>
          </div>

          {/* Subtotales por Familia */}
          {report.porFamilia.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-neutral-900/50 p-4 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Subtotales por Familia
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {report.porFamilia.map((fam) => (
                  <div
                    key={fam.familiaId ?? 'sin-familia'}
                    className="rounded-lg border border-white/10 bg-neutral-950/60 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-gray-100">
                        {fam.familiaNombre}
                      </p>
                      <p className="text-xs text-gray-400">
                        {fam.cantidadProductos} prod. · {fam.cantidadRegistros}{' '}
                        reg.
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-white">
                        {formatKg(fam.pesoBrutoTotal)}
                      </p>
                      {report.comparativoActivo && fam.comparativo && (
                        <p
                          className={`text-xs ${
                            fam.comparativo.diferenciaPesoBruto >= 0
                              ? 'text-emerald-400'
                              : 'text-red-400'
                          }`}
                        >
                          {fam.comparativo.diferenciaPesoBruto >= 0 ? '+' : ''}
                          {fam.comparativo.variacionPorcentajeBruto ?? 0}%
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tabla agrupada por Producto */}
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-neutral-900/70">
            <table className="table table-zebra w-full text-sm">
              <thead>
                <tr>
                  <th className="uppercase font-bold">Familia</th>
                  <th className="uppercase font-bold">Producto</th>
                  <th className="uppercase font-bold text-right">Registros</th>
                  <th className="uppercase font-bold text-right">
                    Peso Bruto {report.comparativoActivo ? 'P1' : ''}
                  </th>
                  <th className="uppercase font-bold text-right">
                    Peso Neto {report.comparativoActivo ? 'P1' : ''}
                  </th>
                  <th className="uppercase font-bold text-right">Despachado</th>
                  {report.comparativoActivo && (
                    <>
                      <th className="uppercase font-bold text-right text-amber-300">
                        Reg. P2
                      </th>
                      <th className="uppercase font-bold text-right text-amber-300">
                        Bruto P2
                      </th>
                      <th className="uppercase font-bold text-right text-amber-300">
                        Diferencia
                      </th>
                      <th className="uppercase font-bold text-right text-amber-300">
                        Var. %
                      </th>
                    </>
                  )}
                  <th className="uppercase font-bold text-center">Origen</th>
                </tr>
              </thead>
              <tbody>
                {report.productos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={report.comparativoActivo ? 11 : 7}
                      className="text-center py-10 text-gray-400"
                    >
                      No hay registros de pesaje para los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  report.productos.map((item) => (
                    <tr key={item.productId}>
                      <td className="text-gray-300">{item.familiaNombre}</td>
                      <td>
                        <div className="font-medium text-white">
                          {item.productNombre}
                        </div>
                        <div className="text-xs font-mono text-gray-400">
                          {item.productCodigo}
                        </div>
                      </td>
                      <td className="text-right font-semibold">
                        {item.cantidadRegistros}
                      </td>
                      <td className="text-right">
                        {formatKg(item.pesoBrutoTotal)}
                      </td>
                      <td className="text-right text-emerald-300">
                        {formatKg(item.pesoNetoTotal)}
                      </td>
                      <td className="text-right text-gray-300">
                        {formatKg(item.pesoDespachoTotal)}
                      </td>
                      {report.comparativoActivo && item.comparativo && (
                        <>
                          <td className="text-right text-gray-300">
                            {item.comparativo.cantidadRegistrosAnterior}
                          </td>
                          <td className="text-right text-gray-300">
                            {formatKg(item.comparativo.pesoBrutoAnterior)}
                          </td>
                          <td
                            className={`text-right font-medium ${
                              item.comparativo.diferenciaPesoBruto >= 0
                                ? 'text-emerald-400'
                                : 'text-red-400'
                            }`}
                          >
                            {formatSignedKg(
                              item.comparativo.diferenciaPesoBruto,
                            )}
                          </td>
                          <td
                            className={`text-right font-semibold ${
                              item.comparativo.diferenciaPesoBruto >= 0
                                ? 'text-emerald-400'
                                : 'text-red-400'
                            }`}
                          >
                            {item.comparativo.diferenciaPesoBruto >= 0
                              ? '+'
                              : ''}
                            {item.comparativo.variacionPorcentajeBruto ?? 0}%
                          </td>
                        </>
                      )}
                      <td className="text-center">
                        <button
                          onClick={() => openDetail(item)}
                          className="btn btn-ghost btn-xs text-sky-300 hover:text-sky-200"
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {report.productos.length > 0 && (
                <tfoot>
                  <tr className="bg-white/10 font-bold text-white">
                    <td colSpan={2}>
                      TOTAL GENERAL ({report.totales.cantidadProductos}{' '}
                      producto(s))
                    </td>
                    <td className="text-right">
                      {report.totales.cantidadRegistros}
                    </td>
                    <td className="text-right">
                      {formatKg(report.totales.pesoBrutoTotal)}
                    </td>
                    <td className="text-right text-emerald-300">
                      {formatKg(report.totales.pesoNetoTotal)}
                    </td>
                    <td className="text-right">
                      {formatKg(report.totales.pesoDespachoTotal)}
                    </td>
                    {report.comparativoActivo && report.totalesComparativo && (
                      <>
                        <td className="text-right">
                          {report.totalesComparativo.cantidadRegistrosAnterior}
                        </td>
                        <td className="text-right">
                          {formatKg(report.totalesComparativo.pesoBrutoAnterior)}
                        </td>
                        <td className="text-right">
                          {formatSignedKg(
                            report.totalesComparativo.diferenciaPesoBruto,
                          )}
                        </td>
                        <td className="text-right">
                          {report.totalesComparativo.diferenciaPesoBruto >= 0
                            ? '+'
                            : ''}
                          {report.totalesComparativo.variacionPorcentajeBruto ??
                            0}
                          %
                        </td>
                      </>
                    )}
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </>
      ) : null}

      {/* Modal de detalle con acceso al registro de pesaje de origen */}
      <Modal
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        maxWidth="max-w-4xl"
        title={
          detailProduct
            ? `Detalle de pesajes — ${detailProduct.productCodigo} (${detailProduct.productNombre})`
            : 'Detalle de pesajes'
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-gray-400">
            Período: {applied.from} al {applied.to} · {detailTotal} registro(s)
            encontrado(s).
          </p>

          {detailLoading ? (
            <div className="py-10 text-center text-gray-400">
              Cargando registros de origen...
            </div>
          ) : detailRows.length === 0 ? (
            <div className="py-10 text-center text-gray-400">
              No hay registros individuales en el Período 1.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-zebra w-full text-xs">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Código Pallet</th>
                    <th>Placa</th>
                    <th>Operador</th>
                    <th className="text-right">Bruto</th>
                    <th className="text-right">Neto</th>
                    <th className="text-center">Estado</th>
                    <th className="text-center">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {detailRows.map((row) => (
                    <tr key={row.palletId}>
                      <td>{formatDateTime(row.createdAt)}</td>
                      <td className="font-mono">{row.codigo}</td>
                      <td>{row.placa}</td>
                      <td>{row.usuarioNombre}</td>
                      <td className="text-right">{formatKg(row.pesoTotal)}</td>
                      <td className="text-right text-emerald-300">
                        {formatKg(row.pesoNeto)}
                      </td>
                      <td className="text-center">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            row.descargado
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {row.descargado ? 'Despachado' : 'Almacenado'}
                        </span>
                      </td>
                      <td className="text-center">
                        <button
                          onClick={() => {
                            setDetailProduct(null)
                            navigate(
                              `/pesajes?search=${encodeURIComponent(row.codigo)}`,
                            )
                          }}
                          className="btn btn-ghost btn-xs text-sky-300"
                        >
                          Ir al pesaje →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={detailPage}
            pageSize={detailPageSize}
            total={detailTotal}
            onChange={setDetailPage}
          />
        </div>
      </Modal>
    </div>
  )
}
