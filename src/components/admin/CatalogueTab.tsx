import { useState, type FormEvent } from 'react';
import { Download, Pencil, Plus, RotateCw, Trash2, X } from 'lucide-react';
import {
  MACHINE_CATEGORIES,
  type Machine,
  type MachineCategory,
  type MachineImageKey,
} from '../../types/models';
import { formatINR } from '../../lib/format';
import { downloadCsv } from '../../lib/exports';
import { deleteMachine, saveMachine, seedInitialCatalogue } from '../../lib/firestoreService';
import { MachineImage } from '../MachineImage';

interface CatalogueTabProps {
  machines: Machine[];
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function CatalogueTab({ machines, onRefresh, onNotify }: CatalogueTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Machine | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [modelCode, setModelCode] = useState('');
  const [category, setCategory] = useState<MachineCategory>('Wood CNC Router');
  const [workingArea, setWorkingArea] = useState('');
  const [spindlePower, setSpindlePower] = useState('');
  const [driveSystem, setDriveSystem] = useState('');
  const [controlSystem, setControlSystem] = useState('');
  const [guideRails, setGuideRails] = useState('');
  const [tableType, setTableType] = useState('');
  const [basePrice, setBasePrice] = useState(540000);
  const [gstRate, setGstRate] = useState(18);
  const [hsnCode, setHsnCode] = useState('84659990');
  const [warrantyMonths, setWarrantyMonths] = useState(12);
  const [leadTimeDays, setLeadTimeDays] = useState(20);
  const [imageKey, setImageKey] = useState<MachineImageKey>('wood');
  const [shortDescription, setShortDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(10);

  function openNew() {
    setEditing(null);
    setName('');
    setModelCode('');
    setCategory('Wood CNC Router');
    setWorkingArea('1300 × 2500 × 300 mm');
    setSpindlePower('4.5 kW Air-Cooled');
    setDriveSystem('Easy Servo with Helical Rack');
    setControlSystem('NK-105 G2 DSP');
    setGuideRails('25 mm Hiwin Square Rails');
    setTableType('Aluminum T-Slot Bed');
    setBasePrice(550000);
    setGstRate(18);
    setHsnCode('84659990');
    setWarrantyMonths(12);
    setLeadTimeDays(20);
    setImageKey('wood');
    setShortDescription('');
    setIsActive(true);
    setSortOrder(machines.length + 1);
    setModalOpen(true);
  }

  function openEdit(m: Machine) {
    setEditing(m);
    setName(m.name);
    setModelCode(m.modelCode);
    setCategory(m.category);
    setWorkingArea(m.workingArea);
    setSpindlePower(m.spindlePower);
    setDriveSystem(m.driveSystem);
    setControlSystem(m.controlSystem);
    setGuideRails(m.guideRails || '');
    setTableType(m.tableType || '');
    setBasePrice(m.basePrice);
    setGstRate(m.gstRate);
    setHsnCode(m.hsnCode);
    setWarrantyMonths(m.warrantyMonths);
    setLeadTimeDays(m.leadTimeDays);
    setImageKey(m.imageKey);
    setShortDescription(m.shortDescription);
    setIsActive(m.isActive);
    setSortOrder(m.sortOrder);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveMachine(
        {
          name,
          modelCode,
          category,
          workingArea,
          spindlePower,
          driveSystem,
          controlSystem,
          guideRails: guideRails || undefined,
          tableType: tableType || undefined,
          basePrice: Number(basePrice) || 0,
          gstRate: Number(gstRate) || 18,
          hsnCode,
          warrantyMonths: Number(warrantyMonths) || 12,
          leadTimeDays: Number(leadTimeDays) || 20,
          imageKey,
          shortDescription,
          isActive,
          sortOrder: Number(sortOrder) || 10,
        },
        editing?.id
      );
      onNotify('success', editing ? `Updated ${modelCode} price & specs.` : `Added ${modelCode} to catalogue.`);
      setModalOpen(false);
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to save machine record.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSeed() {
    if (machines.length > 0 && !window.confirm('Sync/overwrite official kedarcnc.in 8-machine catalogue into Firestore?')) return;
    setSeeding(true);
    try {
      const n = await seedInitialCatalogue();
      onNotify('success', `Loaded ${n} official Kedar Mechatronics models into Firestore.`);
      await onRefresh();
    } catch {
      onNotify('error', 'Could not seed catalogue.');
    } finally {
      setSeeding(false);
    }
  }

  async function handleDelete(m: Machine) {
    if (!window.confirm(`Delete "${m.name}" (${m.modelCode}) from catalogue?`)) return;
    try {
      await deleteMachine(m.id);
      onNotify('success', 'Machine removed.');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to delete machine.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">CNC Catalogue &amp; Price Management</h2>
          <p className="text-xs text-slate-500">
            Changes update both the public catalogue and new quotation drafts immediately
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
            {machines.length === 0 ? 'Load Official Catalogue' : 'Sync Default Models'}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `Kedar_Price_List_${new Date().toISOString().slice(0, 10)}.csv`,
                ['Model', 'Name', 'Category', 'Working Area', 'HSN', 'Base Price (INR)', 'GST %', 'Lead Time Days', 'Active'],
                machines.map((m) => [m.modelCode, m.name, m.category, m.workingArea, m.hsnCode, m.basePrice, m.gstRate, m.leadTimeDays, m.isActive ? 'Yes' : 'No'])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Price List CSV
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Machine
          </button>
        </div>
      </div>

      {machines.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-800 mb-1">No machines saved in Firestore yet</p>
          <p className="text-xs text-slate-500 mb-4">
            Click below to populate the official Kedar Mechatronics models (KM-1325, KM-1530, KDH-1825, Stone CNC, Rotary Pillar, Temple Carving).
          </p>
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            {seeding ? 'Loading...' : 'Load Official kedarcnc.in Catalogue'}
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Model</th>
                  <th className="py-3 px-4">Category / Specs</th>
                  <th className="py-3 px-4">HSN / GST</th>
                  <th className="py-3 px-4 text-right">Base Price (Ex-Works)</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {machines.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <MachineImage imageKey={m.imageKey} imageUrl={m.imageUrl} alt={m.name} className="w-14 h-10 rounded-md border border-slate-200 shrink-0" />
                        <div>
                          <div className="font-semibold text-slate-900 text-xs sm:text-sm">{m.name}</div>
                          <div className="font-mono text-xs text-slate-500">{m.modelCode}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="text-slate-800">{m.category}</div>
                      <div className="text-slate-500">{m.workingArea}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700">
                      {m.hsnCode} · {m.gstRate}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(m.basePrice)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={m.isActive ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                        {m.isActive ? 'Public' : 'Hidden'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(m)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100 mr-1.5 cursor-pointer">
                        <Pencil className="w-3 h-3" />
                        Edit Price
                      </button>
                      <button type="button" onClick={() => handleDelete(m)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{editing ? `Edit ${editing.modelCode}` : 'Add CNC Machine'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Machine Name *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Model Code *</label>
                <input required value={modelCode} onChange={(e) => setModelCode(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value as MachineCategory)} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg">
                  {MACHINE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Image Template</label>
                <select value={imageKey} onChange={(e) => setImageKey(e.target.value as MachineImageKey)} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg">
                  <option value="wood">Wood CNC Router</option>
                  <option value="stone">Stone CNC Router</option>
                  <option value="double_head">Double Head CNC</option>
                  <option value="rotary">Rotary &amp; Pillar CNC</option>
                  <option value="factory">Factory / Accessories</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Base Price (INR, excl. GST) *</label>
                <input required type="number" min={0} value={basePrice} onChange={(e) => setBasePrice(Number(e.target.value))} className="w-full px-3 py-2 font-mono tabular-nums border border-slate-200 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">GST %</label>
                  <select value={gstRate} onChange={(e) => setGstRate(Number(e.target.value))} className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg tabular-nums">
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                    <option value={28}>28%</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">HSN Code *</label>
                  <input required value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} className="w-full px-2 py-2 font-mono border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Working Area *</label>
                <input required value={workingArea} onChange={(e) => setWorkingArea(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Spindle Power *</label>
                <input required value={spindlePower} onChange={(e) => setSpindlePower(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Drive System *</label>
                <input required value={driveSystem} onChange={(e) => setDriveSystem(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Control System *</label>
                <input required value={controlSystem} onChange={(e) => setControlSystem(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Guide Rails</label>
                <input value={guideRails} onChange={(e) => setGuideRails(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Table Type</label>
                <input value={tableType} onChange={(e) => setTableType(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Warranty (Mo)</label>
                  <input type="number" min={0} value={warrantyMonths} onChange={(e) => setWarrantyMonths(Number(e.target.value))} className="w-full px-2 py-2 border border-slate-200 rounded-lg tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Lead Time (Days)</label>
                  <input type="number" min={0} value={leadTimeDays} onChange={(e) => setLeadTimeDays(Number(e.target.value))} className="w-full px-2 py-2 border border-slate-200 rounded-lg tabular-nums" />
                </div>
              </div>
              <div className="flex items-center gap-4 pt-5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="rounded" />
                  Visible on public catalogue
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Short Description *</label>
              <textarea required rows={2} value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer">
                {saving ? 'Saving...' : 'Save Machine'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
