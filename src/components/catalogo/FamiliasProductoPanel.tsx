import { useCallback, useEffect, useState } from 'react'
import { api } from '../../services/api'
import { Pagination } from '../Pagination'
import { Modal } from '../Modal'
import {
  CheckboxField,
  ConfirmModal,
  CustomSelect,
  TextAreaField,
  TextField,
  useToast,
} from '../ui'
import { useAuth } from '../../lib/auth'

type FamiliaProducto = {
  id: string
  codigo: string
  nombre: string
  descripcion?: string | null
  activo: boolean
  orden: number
  _count?: { products: number }
}

const emptyForm = {
  codigo: '',
  nombre: '',
  descripcion: '',
  activo: true,
  orden: 0,
}

export function FamiliasProductoPanel({
  onChanged,
}: {
  onChanged?: () => void
}) {
  const { hasRole } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<FamiliaProducto[]>([])
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [estado, setEstado] = useState<'all' | 'active' | 'inactive'>('all')
  const [editing, setEditing] = useState<FamiliaProducto | null>(null)
  const [deleting, setDeleting] = useState<FamiliaProducto | null>(null)
  const [deletingLoading, setDeletingLoading] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const pageSize = 10

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedQ(q), 300)
    return () => clearTimeout(handler)
  }, [q])

  useEffect(() => {
    setPage(1)
  }, [debouncedQ, estado])

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const response = await api.get('/familias-producto', {
        params: {
          page,
          limit: pageSize,
          search: debouncedQ || undefined,
          activo: estado === 'all' ? undefined : estado === 'active',
        },
      })
      const responseData = response.data?.data ?? response.data
      const items = responseData?.data ?? responseData ?? []
      setRows(Array.isArray(items) ? items : [])
      setTotal(responseData?.total ?? (Array.isArray(items) ? items.length : 0))
    } catch (err: any) {
      setLoadError(
        err?.message || 'Error al cargar familias de productos.',
      )
      setRows([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [page, debouncedQ, estado])

  useEffect(() => {
    void load()
  }, [load])

  const openNew = () => {
    setEditing({} as FamiliaProducto)
    setForm(emptyForm)
  }

  const openEdit = (item: FamiliaProducto) => {
    setEditing(item)
    setForm({
      codigo: item.codigo,
      nombre: item.nombre,
      descripcion: item.descripcion || '',
      activo: item.activo,
      orden: item.orden ?? 0,
    })
  }

  const save = async () => {
    if (!form.codigo.trim() || !form.nombre.trim()) {
      toast.warning('Código y nombre son obligatorios.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        codigo: form.codigo.trim().toUpperCase(),
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim() || undefined,
        activo: form.activo,
        orden: Number(form.orden) || 0,
      }

      if (editing?.id) {
        await api.patch(`/familias-producto/${editing.id}`, payload)
        toast.success('Familia actualizada correctamente.')
      } else {
        await api.post('/familias-producto', payload)
        toast.success('Familia creada correctamente.')
      }

      await load()
      onChanged?.()
      setEditing(null)
    } catch (err: any) {
      toast.error(err?.message || 'Error al guardar la familia de producto.')
    } finally {
      setSaving(false)
    }
  }

  const toggleActivo = async (item: FamiliaProducto) => {
    try {
      await api.patch(`/familias-producto/${item.id}`, { activo: !item.activo })
      toast.success(
        item.activo ? 'Familia desactivada.' : 'Familia activada.',
      )
      await load()
      onChanged?.()
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo cambiar el estado.')
    }
  }

  const confirmRemove = async () => {
    if (!deleting) return
    setDeletingLoading(true)
    try {
      await api.delete(`/familias-producto/${deleting.id}`)
      toast.success('Familia eliminada correctamente.')
      setDeleting(null)
      await load()
      onChanged?.()
    } catch (err: any) {
      toast.error(err?.message || 'Error al eliminar la familia.')
    } finally {
      setDeletingLoading(false)
    }
  }

  return (
    <div className="space-y-5 w-full">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-5">
          <TextField
            label="Buscar"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Código o nombre"
          />
        </div>

        <div className="sm:col-span-3">
          <CustomSelect
            label="Estado"
            value={estado}
            onChange={(val) => setEstado(val as typeof estado)}
            searchable={false}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'active', label: 'Activos' },
              { value: 'inactive', label: 'Inactivos' },
            ]}
          />
        </div>

        <div className="sm:col-span-4 flex justify-end">
          <button onClick={openNew} className="btn btn-primary w-full sm:w-auto">
            NUEVA FAMILIA
          </button>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="btn btn-ghost btn-xs text-red-100"
          >
            Reintentar
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20 text-gray-400">
          Cargando familias de productos...
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-zebra w-full">
            <thead>
              <tr>
                <th className="uppercase font-bold">Código</th>
                <th className="uppercase font-bold">Nombre</th>
                <th className="uppercase font-bold">Descripción</th>
                <th className="uppercase font-bold text-center">Productos</th>
                <th className="uppercase font-bold text-center">Orden</th>
                <th className="uppercase font-bold text-center">Estado</th>
                <th className="uppercase font-bold text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-400">
                    No existen familias registradas
                  </td>
                </tr>
              ) : (
                rows.map((item) => (
                  <tr key={item.id}>
                    <td className="font-mono text-xs">{item.codigo}</td>
                    <td className="font-medium">{item.nombre}</td>
                    <td className="text-gray-400">{item.descripcion || '—'}</td>
                    <td className="text-center">{item._count?.products ?? 0}</td>
                    <td className="text-center">{item.orden ?? 0}</td>
                    <td className="text-center">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.activo
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-gray-500/20 text-gray-400'
                        }`}
                      >
                        {item.activo ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                    <td className="text-center space-x-2">
                      <button
                        onClick={() => openEdit(item)}
                        className="btn btn-ghost btn-sm"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => void toggleActivo(item)}
                        className="btn btn-ghost btn-sm"
                      >
                        {item.activo ? 'Desactivar' : 'Activar'}
                      </button>
                      {hasRole('admin') && (
                        <button
                          onClick={() => setDeleting(item)}
                          className="btn btn-sm bg-red-500/20 text-red-300 hover:bg-red-500/30"
                        >
                          Eliminar
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between mt-4">
        <span className="text-sm text-gray-400">
          {total > 0
            ? `Mostrando ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} de ${total} registros`
            : 'No hay registros'}
        </span>
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onChange={setPage}
        />
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={
          editing?.id
            ? 'Editar familia de producto'
            : 'Nueva familia de producto'
        }
      >
        <div className="space-y-4">
          <TextField
            label="Código *"
            className="uppercase"
            value={form.codigo}
            onChange={(e) =>
              setForm({ ...form, codigo: e.target.value.toUpperCase() })
            }
            placeholder="Ej: BAT-AUTO"
          />

          <TextField
            label="Nombre *"
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            placeholder="Ej: Baterías Automotrices"
          />

          <TextAreaField
            label="Descripción"
            rows={2}
            value={form.descripcion}
            onChange={(e) =>
              setForm({ ...form, descripcion: e.target.value })
            }
            placeholder="Descripción opcional"
          />

          <div className="grid grid-cols-2 gap-3 items-end">
            <TextField
              label="Orden"
              type="number"
              min={0}
              value={form.orden}
              onChange={(e) =>
                setForm({ ...form, orden: Number(e.target.value) || 0 })
              }
            />

            <div className="pb-2">
              <CheckboxField
                label="Activa"
                checked={form.activo}
                onChange={(checked) => setForm({ ...form, activo: checked })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setEditing(null)}
              className="btn btn-ghost"
              disabled={saving}
            >
              Cancelar
            </button>
            <button
              onClick={() => void save()}
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        title="Eliminar familia de producto"
        message={
          (deleting?._count?.products ?? 0) > 0
            ? `La familia "${deleting?.nombre}" tiene ${deleting?._count?.products} producto(s) asociado(s). Si la eliminas, quedarán "Sin familia". ¿Deseas continuar?`
            : `¿Seguro que deseas eliminar la familia "${deleting?.nombre}"?`
        }
        confirmLabel="Eliminar"
        danger
        loading={deletingLoading}
        onConfirm={() => void confirmRemove()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
