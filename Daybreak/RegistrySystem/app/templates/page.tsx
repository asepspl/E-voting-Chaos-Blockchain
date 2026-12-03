"use client";

import { useState, useEffect } from "react";
import { Trash2, Save, Plus, Copy, FileText, UserPlus, Trash, CloudUpload, Link, Loader2, Edit2 } from "lucide-react";
import SidebarLayout from "@/components/SidebarLayout";
import { CANDIDATE_TYPE_LABELS, CandidateTypeValue, KPU_COLORS } from "@/constants/contract";
import { useLanguage } from "@/components/LanguageProvider";

import { DEFAULT_PRESETS, CandidateInput, Template } from "@/constants/presets";

const EMPTY_CANDIDATE: CandidateInput = {
  firstName: "", lastName: "", description: "", photoIPFS: "", cType: 0,
};

export default function TemplatesPage() {
  const { t, language } = useLanguage();
  const [templates, setTemplates] = useState<Template[]>([]);

  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);

  const [newTemplateName, setNewTemplateName] = useState("");
  const [currentCandidate, setCurrentCandidate] = useState<CandidateInput>(EMPTY_CANDIDATE);

  const [isUploading, setIsUploading]           = useState(false);
  const [isUploading1, setIsUploading1]         = useState(false);
  const [isUploading2, setIsUploading2]         = useState(false);
  const [showManualIPFS, setShowManualIPFS]     = useState(false);
  const [editingCandidateIndex, setEditingCandidateIndex] = useState<number | null>(null);

  const [photo1, photo2] = currentCandidate.photoIPFS ? currentCandidate.photoIPFS.split('|') : ["", ""];

  const getPhotoUrl = (cid: string, text: string) => {
    if (!cid) return "";
    if (cid.startsWith("QmXoypizjW3W")) {
      return `https://placehold.co/400x533/e2e8f0/94a3b8?text=${encodeURIComponent(text)}`;
    }
    return `https://ipfs.io/ipfs/${cid}`;
  };

  const photo1Url = getPhotoUrl(photo1, currentCandidate.firstName || "Capres");
  const photo2Url = getPhotoUrl(photo2, currentCandidate.lastName || "Cawapres");

  const uploadToIPFS = async (file: File): Promise<string> => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/upload-ipfs", { method: "POST", body: form });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || "Upload gagal");
    return data.cid as string;
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { alert("Ukuran file maksimal adalah 5MB"); return; }
    setIsUploading(true);
    try {
      const cid = await uploadToIPFS(file);
      setCurrentCandidate(prev => ({ ...prev, photoIPFS: cid }));
    } catch (err) {
      console.error("Gagal mengunggah foto ke IPFS:", err);
      alert("Gagal mengunggah foto ke IPFS. Silakan coba lagi.");
    } finally {
      setIsUploading(false);
    }
  };

  const handlePairImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 1 | 2) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { alert("Ukuran file maksimal adalah 5MB"); return; }
    if (target === 1) setIsUploading1(true);
    else setIsUploading2(true);
    try {
      const cid = await uploadToIPFS(file);
      setCurrentCandidate(prev => {
        const [p1, p2] = prev.photoIPFS ? prev.photoIPFS.split('|') : ["", ""];
        return { ...prev, photoIPFS: target === 1 ? `${cid}|${p2}` : `${p1}|${cid}` };
      });
    } catch (err) {
      console.error("Gagal mengunggah foto ke IPFS:", err);
      alert("Gagal mengunggah foto ke IPFS. Silakan coba lagi.");
    } finally {
      if (target === 1) setIsUploading1(false);
      else setIsUploading2(false);
    }
  };

  useEffect(() => {
    const stored = localStorage.getItem("tps_candidate_templates");
    if (stored) {
      try {
        setTemplates(JSON.parse(stored));
      } catch (e) {
        console.error("Failed to parse templates", e);
      }
    } else {

      setTemplates(DEFAULT_PRESETS);
      localStorage.setItem("tps_candidate_templates", JSON.stringify(DEFAULT_PRESETS));
    }
  }, []);

  const saveToStorage = (data: Template[]) => {
    localStorage.setItem("tps_candidate_templates", JSON.stringify(data));
  };

  const createTemplate = () => {
    if (!newTemplateName.trim()) return alert(t.templateNameRequired);
    const nt: Template = {
      id: Date.now().toString(),
      name: newTemplateName.trim(),
      candidates: []
    };
    const updated = [...templates, nt];
    setTemplates(updated);
    saveToStorage(updated);
    setNewTemplateName("");
    setSelectedTemplate(nt);
  };

  const deleteTemplate = (id: string) => {
    if (!confirm(t.deleteTemplateConfirm)) return;
    const updated = templates.filter(t => t.id !== id);
    setTemplates(updated);
    saveToStorage(updated);
    if (selectedTemplate?.id === id) setSelectedTemplate(null);
  };

  const renameTemplate = (id: string, currentName: string) => {
    const promptText = language === 'id' ? 'Masukkan nama template baru:' : 'Enter new template name:';
    const newName = prompt(promptText, currentName);
    if (newName === null) return;
    const trimmed = newName.trim();
    if (!trimmed) {
      alert(language === 'id' ? 'Nama template tidak boleh kosong!' : 'Template name cannot be empty!');
      return;
    }
    const updatedList = templates.map(temp => {
      if (temp.id === id) {
        const updated = { ...temp, name: trimmed };
        if (selectedTemplate?.id === id) {
          setSelectedTemplate(updated);
        }
        return updated;
      }
      return temp;
    });
    setTemplates(updatedList);
    saveToStorage(updatedList);
  };

  const addCandidateToSelected = () => {
    if (!selectedTemplate) return;
    const isPair = [0, 5, 6, 7].includes(currentCandidate.cType);
    if (!currentCandidate.firstName.trim() || !currentCandidate.description.trim()) {
      return alert(t.nameDescRequired);
    }
    if (isPair && !currentCandidate.lastName.trim()) {
      return alert(t.viceNameRequired);
    }

    let updatedCandidates;
    if (editingCandidateIndex !== null) {
      updatedCandidates = [...selectedTemplate.candidates];
      updatedCandidates[editingCandidateIndex] = currentCandidate;
      setEditingCandidateIndex(null);
    } else {
      updatedCandidates = [...selectedTemplate.candidates, currentCandidate];
    }

    const updatedTemplate = { ...selectedTemplate, candidates: updatedCandidates };

    const updatedList = templates.map(t => t.id === selectedTemplate.id ? updatedTemplate : t);
    setTemplates(updatedList);
    saveToStorage(updatedList);
    setSelectedTemplate(updatedTemplate);
    setCurrentCandidate(EMPTY_CANDIDATE);
  };

  const removeCandidateFromSelected = (index: number) => {
    if (!selectedTemplate) return;
    const updatedCandidates = selectedTemplate.candidates.filter((_, i) => i !== index);
    const updatedTemplate = { ...selectedTemplate, candidates: updatedCandidates };

    const updatedList = templates.map(t => t.id === selectedTemplate.id ? updatedTemplate : t);
    setTemplates(updatedList);
    saveToStorage(updatedList);
    setSelectedTemplate(updatedTemplate);
  };

  return (
    <SidebarLayout title={t.templates}>
      <div className="flex flex-col lg:flex-row gap-8 text-slate-900 dark:text-slate-100">

        {}
        <div className="w-full lg:w-1/3 space-y-6">
          <div className="bg-white dark:bg-[#151515] border dark:border-white/10 rounded-3xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg flex items-center gap-2 dark:text-white">
                <FileText size={18} className="text-blue-600" />
                {t.templateListTitle}
              </h3>
              <button
                onClick={() => {
                  if (confirm("Reset seluruh daftar template ke preset bawaan pemilu historis?")) {
                    setTemplates(DEFAULT_PRESETS);
                    saveToStorage(DEFAULT_PRESETS);
                    setSelectedTemplate(null);
                  }
                }}
                className="text-[10px] px-2.5 py-1.5 bg-slate-100 dark:bg-[#222] border dark:border-white/10 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/30 text-slate-700 dark:text-slate-300 rounded-lg font-bold transition cursor-pointer"
              >
                Reset Preset
              </button>
            </div>

            <div className="flex gap-2 mb-6">
              <input
                placeholder={t.newTemplatePlaceholder}
                value={newTemplateName}
                onChange={e => setNewTemplateName(e.target.value)}
                className="flex-1 p-3 border dark:border-white/10 rounded-xl text-sm outline-none focus:border-blue-500 bg-slate-50 dark:bg-[#222] dark:text-white"
              />
              <button
                onClick={createTemplate}
                className="p-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition"
              >
                <Plus size={20} />
              </button>
            </div>

            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {templates.length === 0 ? (
                <div className="text-center py-10 text-slate-400 dark:text-slate-500 border border-dashed dark:border-white/10 rounded-2xl">
                  {t.noTemplatesYet}
                </div>
              ) : (
                templates.map(tItem => (
                  <div
                    key={tItem.id}
                    onClick={() => setSelectedTemplate(tItem)}
                    className={`p-4 rounded-2xl cursor-pointer border transition-all flex justify-between items-center group ${
                      selectedTemplate?.id === tItem.id
                        ? "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-900/50 shadow-sm"
                        : "bg-white dark:bg-[#222] border-transparent hover:bg-slate-50 dark:hover:bg-[#2a2a2a] hover:border-slate-200 dark:hover:border-white/10"
                    }`}
                  >
                    <div>
                      <p className={`font-bold ${selectedTemplate?.id === tItem.id ? "text-blue-900 dark:text-blue-400" : "text-slate-800 dark:text-slate-200"}`}>
                        {tItem.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{tItem.candidates.length} {t.candidate}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          renameTemplate(tItem.id, tItem.name);
                        }}
                        className="text-slate-300 dark:text-slate-600 hover:text-blue-500 dark:hover:text-blue-400 p-2 opacity-0 group-hover:opacity-100 transition-opacity"
                        title={language === 'id' ? 'Ubah Nama' : 'Rename'}
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteTemplate(tItem.id);
                        }}
                        className="text-slate-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400 p-2 opacity-0 group-hover:opacity-100 transition-opacity"
                        title={language === 'id' ? 'Hapus' : 'Delete'}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {}
        <div className="flex-1">
          {selectedTemplate ? (
            <div className="space-y-6">
              {}
              <div className="bg-white dark:bg-[#151515] border dark:border-white/10 rounded-3xl p-6 shadow-sm flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{selectedTemplate.name}</h2>
                    <button
                      onClick={() => renameTemplate(selectedTemplate.id, selectedTemplate.name)}
                      className="p-1 text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer flex items-center justify-center border-none bg-transparent"
                      title={language === 'id' ? 'Ubah Nama Template' : 'Rename Template'}
                    >
                      <Edit2 size={16} />
                    </button>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-sm">{t.editTemplateDesc}</p>
                </div>
                <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 rounded-xl text-xs font-bold flex items-center gap-2 border border-emerald-100 dark:border-emerald-900/50">
                  <Save size={14} /> AUTO SAVED
                </div>
              </div>

              {}
              <div className="bg-slate-50 dark:bg-[#1a1a1a] border border-dashed border-slate-300 dark:border-white/10 rounded-3xl p-6 space-y-4">
                <h3 className="font-bold flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <UserPlus size={18} />
                  {t.addCandidateTitle}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    placeholder={
                      [0,5,6,7].includes(currentCandidate.cType)
                        ? t.candidateNamePresPlaceholder
                        : t.firstNamePlaceholder
                    }
                    value={currentCandidate.firstName}
                    onChange={e => setCurrentCandidate({ ...currentCandidate, firstName: e.target.value })}
                    className="p-3 bg-white dark:bg-[#222] dark:text-white border dark:border-white/10 rounded-xl outline-none focus:border-blue-500"
                  />
                  <input
                    placeholder={
                      [0,5,6,7].includes(currentCandidate.cType)
                        ? t.candidateNameVicePlaceholder
                        : t.lastNamePlaceholder
                    }
                    value={currentCandidate.lastName}
                    onChange={e => setCurrentCandidate({ ...currentCandidate, lastName: e.target.value })}
                    className="p-3 bg-white dark:bg-[#222] dark:text-white border dark:border-white/10 rounded-xl outline-none focus:border-blue-500"
                  />
                  <select
                    value={currentCandidate.cType}
                    onChange={e => setCurrentCandidate({ ...currentCandidate, cType: Number(e.target.value) })}
                    className="p-3 bg-white dark:bg-[#222] dark:text-white border dark:border-white/10 rounded-xl col-span-full cursor-pointer"
                  >
                    {(Object.entries(CANDIDATE_TYPE_LABELS) as [string, string][]).map(([val]) => (
                      <option key={val} value={Number(val)}>{t[`candidateTypeLabel${val}` as keyof typeof t]}</option>
                    ))}
                  </select>
                  {}
                  <div className="col-span-full space-y-3">
                    <label className="block text-[10px] font-bold text-slate-400 ml-1 uppercase">
                      {t.ipfsHashPlaceholder || "Foto Profil Kandidat (IPFS)"}
                    </label>

                    {currentCandidate.photoIPFS ? (

                      <div className="relative group overflow-hidden bg-white dark:bg-black/40 border border-slate-200 dark:border-white/5 rounded-2xl p-4 flex items-center gap-4 transition-all duration-300 hover:shadow-md">
                        <div className="w-16 h-20 bg-slate-200 dark:bg-[#222] rounded-xl overflow-hidden shadow-inner shrink-0 relative">
                          <img
                            src={getPhotoUrl(currentCandidate.photoIPFS, `${currentCandidate.firstName} ${currentCandidate.lastName}`.trim() || "Kandidat")}
                            alt="Pratinjau Kandidat"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.src = "https://placehold.co/400x533/e2e8f0/94a3b8?text=Error+Load";
                            }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-black text-slate-800 dark:text-white truncate">
                            Foto Berhasil Diunggah!
                          </p>
                          <p className="text-[10px] font-mono text-slate-400 truncate mt-1">
                            CID: {currentCandidate.photoIPFS}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              type="button"
                              onClick={() => setShowManualIPFS(!showManualIPFS)}
                              className="text-[9px] font-black text-blue-600 dark:text-blue-400 uppercase hover:underline cursor-pointer"
                            >
                              {showManualIPFS ? "Sembunyikan Hash" : "Ubah Hash Manual"}
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCurrentCandidate(prev => ({ ...prev, photoIPFS: "" }))}
                          className="w-8 h-8 rounded-full bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center transition cursor-pointer"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    ) : (

                      <label className={`group cursor-pointer relative bg-white dark:bg-[#222] border-2 border-dashed ${isUploading ? 'border-blue-400 bg-blue-50/10' : 'border-slate-200 dark:border-white/10 hover:border-blue-500 dark:hover:border-blue-400'} rounded-2xl p-6 flex flex-col items-center justify-center text-center transition-all duration-300 hover:shadow-inner`}>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={isUploading}
                          className="hidden"
                        />
                        {isUploading ? (
                          <div className="flex flex-col items-center py-2 animate-pulse">
                            <Loader2 className="animate-spin text-blue-600 mb-3" size={28} />
                            <p className="text-xs font-black text-blue-600 dark:text-blue-400">
                              Mengunggah Foto ke IPFS...
                            </p>
                            <p className="text-[10px] text-slate-400 mt-1">
                              Menyimpan secara terdesentralisasi di IPFS
                            </p>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center py-2">
                            <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-[#111] flex items-center justify-center text-slate-400 dark:text-slate-500 mb-3 shadow-inner group-hover:scale-105 group-hover:text-blue-500 transition-all duration-300">
                                <CloudUpload size={24} />
                            </div>
                            <p className="text-xs font-black text-slate-700 dark:text-slate-300">
                              Pilih Foto / Klik untuk Unggah
                            </p>
                            <p className="text-[9px] text-slate-400 mt-1 font-medium">
                              Format PNG, JPG, JPEG (Maks. 5MB)
                            </p>
                          </div>
                        )}
                      </label>
                    )}

                    {}
                    {!currentCandidate.photoIPFS && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setShowManualIPFS(!showManualIPFS)}
                          className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase hover:text-slate-600 hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <Link size={10} /> {showManualIPFS ? "Gunakan Upload Uploader" : "Input Hash IPFS Manual"}
                        </button>
                      </div>
                    )}

                    {showManualIPFS && (
                      <div className="p-3 bg-slate-50 dark:bg-[#1a1a1a] border dark:border-white/5 rounded-xl space-y-2 animate-in slide-in-from-top-2 duration-200">
                        <label className="block text-[9px] font-bold text-slate-400 uppercase">
                          Hash IPFS / CID Manual
                        </label>
                        <input
                          type="text"
                          value={currentCandidate.photoIPFS}
                          onChange={e => setCurrentCandidate({ ...currentCandidate, photoIPFS: e.target.value.replace("ipfs://", "").trim() })}
                          placeholder={
                            [0, 5, 6, 7].includes(currentCandidate.cType)
                              ? "Format: CID_PRESIDEN|CID_WAPRES (opsional jika manual)"
                              : "Masukkan CID murni (contoh: Qm... atau bafy...)"
                          }
                          className="w-full p-2.5 bg-white dark:bg-[#222] border dark:border-white/10 dark:text-white rounded-lg outline-none text-xs font-mono shadow-sm"
                        />
                        <p className="text-[9px] text-slate-400">
                          * Paste hash CID murni. Pasangan dapat menggunakan pemisah pipa `|`.
                        </p>
                      </div>
                    )}
                  </div>
                  <textarea
                    placeholder={t.visionMissionPlaceholder}
                    value={currentCandidate.description}
                    onChange={e => setCurrentCandidate({ ...currentCandidate, description: e.target.value })}
                    className="col-span-full p-3 bg-white dark:bg-[#222] dark:text-white border dark:border-white/10 rounded-xl h-20 outline-none focus:border-blue-500"
                  />
                  <div className="col-span-full flex gap-3">
                    <button
                      onClick={addCandidateToSelected}
                      className="flex-1 py-3 bg-slate-800 dark:bg-blue-600 text-white rounded-xl font-bold hover:bg-slate-900 dark:hover:bg-blue-500 transition-all flex justify-center items-center gap-2 cursor-pointer border-none"
                    >
                      {editingCandidateIndex !== null ? "💾 Simpan Perubahan" : <><Plus size={18} /> {t.addToDraftBtn}</>}
                    </button>
                    {editingCandidateIndex !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCandidateIndex(null);
                          setCurrentCandidate(EMPTY_CANDIDATE);
                        }}
                        className="px-4 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-[#222] dark:hover:bg-[#2a2a2a] text-slate-600 dark:text-slate-400 rounded-xl font-bold transition-all cursor-pointer border-none"
                      >
                        Batal Edit
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {}
              {selectedTemplate.candidates.length > 0 && (
                <div className="overflow-hidden border dark:border-white/10 bg-white dark:bg-[#151515] rounded-2xl shadow-sm">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-[#1a1a1a] border-b dark:border-white/10">
                      <tr>
                        <th className="p-4 font-bold w-12 dark:text-white">#</th>
                        <th className="p-4 font-bold dark:text-white">{t.candidate}</th>
                        <th className="p-4 font-bold dark:text-white">{t.category}</th>
                        <th className="p-4 font-bold text-right dark:text-white">{t.action}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedTemplate.candidates.map((can, idx) => {
                        const kpu = KPU_COLORS[can.cType as CandidateTypeValue];
                        return (
                          <tr key={idx} className="border-b dark:border-white/10 last:border-0 hover:bg-slate-50/50 dark:hover:bg-white/5 transition relative group">
                            <td className="p-4 text-slate-400 dark:text-slate-500 font-mono text-xs">
                              <div className="flex items-center gap-3">
                                <span className="w-1 h-5 rounded-full" style={{ backgroundColor: kpu.accent }} />
                                {idx + 1}
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="font-bold text-slate-800 dark:text-slate-200">
                                {[0,5,6,7].includes(can.cType)
                                  ? `${can.firstName} & ${can.lastName}`
                                  : `${can.firstName} ${can.lastName}`.trim()}
                              </div>
                              <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-xs mt-0.5">{can.description}</div>
                            </td>
                            <td className="p-4">
                              <span className={`px-2.5 py-1 border rounded-lg text-[9px] font-black tracking-wide uppercase whitespace-nowrap ${kpu.badge}`}>
                                {t[`candidateTypeBadge${can.cType}` as keyof typeof t]}
                              </span>
                            </td>
                            <td className="p-4 text-right flex items-center justify-end gap-2">
                               <button
                                 type="button"
                                 onClick={() => {
                                   setEditingCandidateIndex(idx);
                                   setCurrentCandidate({ ...can });

                                   window.scrollTo({ top: 200, behavior: 'smooth' });
                                 }}
                                 className="text-slate-400 dark:text-slate-500 hover:text-blue-500 dark:hover:text-blue-400 transition p-2 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg cursor-pointer flex items-center gap-1 border-none bg-transparent font-bold text-xs"
                               >
                                 ✏️ Edit
                               </button>
                               <button
                                 type="button"
                                 onClick={() => {
                                   if (editingCandidateIndex === idx) {
                                     setEditingCandidateIndex(null);
                                     setCurrentCandidate(EMPTY_CANDIDATE);
                                   }
                                   removeCandidateFromSelected(idx);
                                 }}
                                 className="text-slate-400 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 transition p-2 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg cursor-pointer border-none bg-transparent"
                               >
                                 <Trash2 size={16} />
                               </button>
                             </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="h-full min-h-[400px] flex flex-col items-center justify-center bg-white dark:bg-[#151515] border rounded-3xl border-dashed border-slate-300 dark:border-white/10 text-slate-400 dark:text-slate-500">
              <Copy size={48} strokeWidth={1.5} className="mb-4 opacity-50" />
              <p className="font-medium text-lg dark:text-slate-300">{t.selectOrCreateTemplate}</p>
              <p className="text-sm mt-1">{t.managePresetDesc}</p>
            </div>
          )}
        </div>

      </div>
    </SidebarLayout>
  );
}
