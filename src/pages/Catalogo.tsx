import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../services/api";
import { Modal } from "../components/Modal";
import { Pagination } from "../components/Pagination";
import { FamiliasProductoPanel } from "../components/catalogo/FamiliasProductoPanel";
import {
  ConfirmModal,
  CustomSelect,
  TextField,
  useToast,
} from "../components/ui";

type FamiliaOption = {
  id: string;
  codigo: string;
  nombre: string;
};

type Producto = {
  id: number | string;
  codigo: string;
  nombre: string;
  descripcion?: string;
  familiaId?: string | null;
  familia?: FamiliaOption | null;
};

export default function Catalogo() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "familias" ? "familias" : "productos";
  const [activeTab, setActiveTab] = useState<"productos" | "familias">(initialTab);
  const [rows, setRows] = useState<Producto[]>([]);
  const [familias, setFamilias] = useState<FamiliaOption[]>([]);
  const [familiaFilter, setFamiliaFilter] = useState("");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);

  const [page, setPage] = useState(1);
  const pageSize = 10;

  const loadFamilias = useCallback(async () => {
    try {
      const res = await api.get("/familias-producto", {
        params: { activo: true },
      });
      const payload = res.data?.data ?? res.data;
      setFamilias(Array.isArray(payload) ? payload : payload?.data || []);
    } catch {
      setFamilias([]);
    }
  }, []);

  useEffect(() => {
    void loadFamilias();
  }, [loadFamilias]);

  const switchTab = (tab: "productos" | "familias") => {
    setActiveTab(tab);
    if (tab === "familias") {
      setSearchParams({ tab: "familias" }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
      void loadFamilias();
    }
  };

  // Debounce search query
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQ(q);
    }, 300);
    return () => clearTimeout(handler);
  }, [q]);

  // Reset to page 1 on search or family filter change
  useEffect(() => {
    setPage(1);
  }, [debouncedQ, familiaFilter]);

  // ================== CARGAR ==================
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/products", {
        params: {
          page,
          limit: pageSize,
          search: debouncedQ || undefined,
          familiaId: familiaFilter || undefined,
        },
      });
      const responseData = response.data?.data ?? response.data;
      setRows(responseData?.data || []);
      setTotal(responseData?.total ?? 0);
    } catch (err: any) {
      toast.error(err?.message || "Error al cargar productos");
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQ, familiaFilter]);

  useEffect(() => {
    load();
  }, [load]);

  // ================== MODAL ==================
  const [editing, setEditing] = useState<Producto | null>(null);
  const [form, setForm] = useState({
    codigo: "",
    nombre: "",
    descripcion: "",
    familiaId: "",
  });

  const openNew = () => {
    setEditing({} as Producto);
    setForm({ codigo: "", nombre: "", descripcion: "", familiaId: "" });
  };

  const openEdit = (p: Producto) => {
    setEditing(p);
    setForm({
      codigo: p.codigo,
      nombre: p.nombre,
      descripcion: p.descripcion || "",
      familiaId: p.familiaId || p.familia?.id || "",
    });
  };

  // ================== GUARDAR ==================
  const save = async () => {
    try {
      if (editing?.id) {
        await api.patch(`/products/${editing.id}`, {
          descripcion: form.descripcion,
          familiaId: form.familiaId || null,
        });
        toast.success("Producto actualizado correctamente.");
      } else {
        await api.post("/products", {
          codigo: form.codigo,
          nombre: form.nombre,
          descripcion: form.descripcion,
          ...(form.familiaId ? { familiaId: form.familiaId } : {}),
        });
        toast.success("Producto creado correctamente.");
      }

      await load();
      setEditing(null);
    } catch (err: any) {
      toast.error(err?.message || "Error al guardar el producto.");
    }
  };

  // ================== ELIMINAR ==================
  const [deleteProduct, setDeleteProduct] = useState<Producto | null>(null);

  const confirmDelete = async () => {
    if (!deleteProduct) return;
    try {
      await api.delete(`/products/${deleteProduct.id}`);
      toast.success("Producto eliminado.");
      await load();
      setDeleteProduct(null);
    } catch (err: any) {
      toast.error(err?.message || "No se pudo eliminar el producto.");
    }
  };

  // ================== UI ==================
  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1 className="text-2xl font-bold">CATÁLOGO</h1>
          <p className="text-sm text-gray-400">
            Administra los productos y sus familias para clasificación y reportes.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-neutral-900/80 p-1">
          <button
            type="button"
            onClick={() => switchTab("productos")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "productos"
                ? "bg-brand-orange text-white shadow"
                : "text-gray-300 hover:text-white"
            }`}
          >
            Productos
          </button>
          <button
            type="button"
            onClick={() => switchTab("familias")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "familias"
                ? "bg-brand-orange text-white shadow"
                : "text-gray-300 hover:text-white"
            }`}
          >
            Familias
          </button>
        </div>
      </div>

      {activeTab === "familias" ? (
        <FamiliasProductoPanel onChanged={() => void loadFamilias()} />
      ) : (
        <>

      {/* ================== FILTROS ================== */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-5">
          <TextField
            label="Buscar"
            placeholder="Código (BAT-001) o nombre (Batería)"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div className="sm:col-span-4">
          <CustomSelect
            label="Familia"
            value={familiaFilter}
            onChange={setFamiliaFilter}
            clearable
            placeholder="Todas las familias"
            options={[
              { value: "", label: "Todas las familias" },
              ...familias.map((f) => ({
                value: f.id,
                label: f.nombre,
                sublabel: f.codigo,
              })),
            ]}
          />
        </div>

        <div className="sm:col-span-3 flex justify-end">
          <button onClick={openNew} className="btn btn-primary w-full sm:w-auto">
            NUEVO PRODUCTO
          </button>
        </div>
      </div>

      {/* ================== TABLA ================== */}
      {loading ? (
        <div className="flex justify-center py-20 text-gray-400">
          Cargando productos...
        </div>
      ) : (
        <table className="table table-zebra w-full">
          <thead>
            <tr>
              <th className="uppercase font-bold">Código</th>
              <th className="uppercase font-bold">Nombre</th>
              <th className="uppercase font-bold">Familia</th>
              <th className="uppercase font-bold">Descripción</th>
              <th className="uppercase font-bold text-center">Acciones</th>
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-10 text-gray-400">
                  No existen registros de productos
                </td>
              </tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id}>
                  <td>{p.codigo}</td>
                  <td>{p.nombre}</td>
                  <td>
                    {p.familia ? (
                      <span className="inline-flex rounded-full bg-sky-500/20 px-2.5 py-0.5 text-xs font-medium text-sky-300">
                        {p.familia.nombre}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-500">Sin familia</span>
                    )}
                  </td>
                  <td>{p.descripcion}</td>

                  <td className="text-center space-x-2">
                    <button
                      onClick={() => openEdit(p)}
                      className="btn btn-ghost btn-sm"
                    >
                      Editar
                    </button>

                    <button
                      onClick={() => setDeleteProduct(p)}
                      className="btn btn-sm bg-red-500/20 text-red-300"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      <div className="flex items-center justify-between mt-4">
        <span className="text-sm text-gray-400">
          {total > 0 ? `Mostrando ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} de ${total} registros` : 'No hay registros'}
        </span>
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onChange={setPage}
        />
      </div>

      {/* ================== MODAL CREAR / EDITAR ================== */}
      <Modal
        open={editing !== null}
        title={editing?.id ? "Editar producto" : "Crear producto"}
        onClose={() => setEditing(null)}
      >
        <div className="space-y-4">
          <TextField
            label="Código *"
            placeholder="Ej: BAT-001, AZU-500"
            value={form.codigo}
            disabled={!!editing?.id}
            onChange={(e) =>
              setForm({ ...form, codigo: e.target.value.toUpperCase() })
            }
          />

          <TextField
            label="Nombre *"
            placeholder="Ej: Batería 12V"
            value={form.nombre}
            disabled={!!editing?.id}
            onChange={(e) =>
              setForm({ ...form, nombre: e.target.value })
            }
          />

          <CustomSelect
            label="Familia de producto"
            value={form.familiaId}
            onChange={(val) => setForm({ ...form, familiaId: val })}
            clearable
            placeholder="Sin familia asignada"
            options={[
              { value: "", label: "Sin familia asignada" },
              ...familias.map((f) => ({
                value: f.id,
                label: f.nombre,
                sublabel: f.codigo,
              })),
            ]}
          />

          <TextField
            label="Descripción *"
            placeholder="Descripción breve (Ej: Batería sellada de larga duración)"
            value={form.descripcion}
            onChange={(e) =>
              setForm({ ...form, descripcion: e.target.value })
            }
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              className="btn btn-ghost"
              onClick={() => setEditing(null)}
            >
              Cancelar
            </button>
            <button className="btn btn-primary" onClick={save}>
              Guardar
            </button>
          </div>
        </div>
      </Modal>

      {/* ================== MODAL ELIMINAR ================== */}
      <ConfirmModal
        open={deleteProduct !== null}
        title="Confirmar eliminación"
        message={`¿Eliminar el producto "${deleteProduct?.nombre ?? ""}"?`}
        confirmLabel="Eliminar"
        danger
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteProduct(null)}
      />
        </>
      )}
    </div>
  );
}
