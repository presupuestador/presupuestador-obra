import React, { useState } from 'react';
import { Calculator, FileText, Layers, CheckCircle2 } from 'lucide-react';

export default function App() {
  const [proyecto, setProyecto] = useState('Vivienda Unifamiliar');
  const [superficie, setSuperficie] = useState(120);
  const [costoM2, setCostoM2] = useState(850);
  const [items, setItems] = useState([
    { id: 1, rubro: 'Movimiento de suelos y platea', unidad: 'm²', cantidad: 120, precioUnitario: 180 },
    { id: 2, rubro: 'Mampostería y estructura', unidad: 'm²', cantidad: 120, precioUnitario: 340 },
    { id: 3, rubro: 'Instalaciones, revoques y terminaciones', unidad: 'm²', cantidad: 120, precioUnitario: 330 },
  ]);

  const totalEstimado = items.reduce((acc, item) => acc + item.cantidad * item.precioUnitario, 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-blue-600 text-white">
              <Calculator className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Sistema Integral de Presupuestos y Obra
              </h1>
              <p className="text-sm text-slate-500">
                Gestión de cómputos, costos y avance de obra
              </p>
            </div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2 text-right">
            <span className="text-xs uppercase tracking-wider text-blue-600 font-semibold block">
              Total Presupuestado
            </span>
            <span className="text-2xl font-bold text-blue-900">
              ${totalEstimado.toLocaleString('es-AR')}
            </span>
          </div>
        </header>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Nombre de Obra
            </label>
            <input
              type="text"
              value={proyecto}
              onChange={(e) => setProyecto(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Superficie (m²)
            </label>
            <input
              type="number"
              value={superficie}
              onChange={(e) => setSuperficie(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Referencia USD/m²
            </label>
            <input
              type="number"
              value={costoM2}
              onChange={(e) => setCostoM2(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>Rubros del Presupuesto — {proyecto}</span>
            </div>
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Listo para publicar
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Rubro</th>
                  <th className="px-6 py-3">Unidad</th>
                  <th className="px-6 py-3 text-right">Cantidad</th>
                  <th className="px-6 py-3 text-right">Precio Unit.</th>
                  <th className="px-6 py-3 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const subtotal = item.cantidad * item.precioUnitario;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-medium text-slate-800 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-slate-400" />
                        {item.rubro}
                      </td>
                      <td className="px-6 py-4 text-slate-500">{item.unidad}</td>
                      <td className="px-6 py-4 text-right">
                        <input
                          type="number"
                          value={item.cantidad}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setItems((prev) =>
                              prev.map((row) => (row.id === item.id ? { ...row, cantidad: val } : row))
                            );
                          }}
                          className="w-24 text-right rounded-md border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <input
                          type="number"
                          value={item.precioUnitario}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setItems((prev) =>
                              prev.map((row) =>
                                row.id === item.id ? { ...row, precioUnitario: val } : row
                              )
                            );
                          }}
                          className="w-28 text-right rounded-md border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-slate-900">
                        ${subtotal.toLocaleString('es-AR')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
