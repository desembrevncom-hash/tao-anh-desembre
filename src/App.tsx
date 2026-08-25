import React, { useState, useRef, useEffect } from 'react';
import { 
  generateShopeePack, 
  generateConceptImage, 
  checkQuota, 
  checkHealth 
} from './services/geminiService';
import { MarketingResult } from './types';
import { Button } from './components/Button';
import {
  X,
  Sparkles,
  Layers,
  FlaskConical,
  Microscope,
  Upload,
  Trash2,
  Copy,
  Check,
  Download,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Clock,
  Quote,
  Eye,
  Sliders,
  ShieldCheck,
  FileSpreadsheet
} from 'lucide-react';

const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode; id?: string }> = ({ 
  isOpen, 
  onClose, 
  title, 
  children,
  id = 'modal-container'
}) => {
  if (!isOpen) return null;
  return (
    <div id={id} className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={onClose}></div>
      <div className="relative bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 border border-white/20">
        <div className="px-10 py-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <div className="flex flex-col">
            <h3 className="font-manrope text-2xl sm:text-3xl font-extrabold text-slate-900 uppercase tracking-tight">{title}</h3>
            <span className="text-[10px] font-bold text-lemon uppercase tracking-[0.3em] mt-1">Hệ thống Nhận diện Desembre Official</span>
          </div>
          <button 
            id="modal-close-btn"
            onClick={onClose} 
            className="w-12 h-12 rounded-full hover:bg-gray-200 flex items-center justify-center transition-all bg-gray-100 shadow-sm"
          >
            <X className="w-5 h-5 text-slate-800" />
          </button>
        </div>
        <div className="p-10 max-h-[80vh] overflow-y-auto font-bevietnam custom-scrollbar">
          {children}
        </div>
      </div>
    </div>
  );
};

const ImagePreviewModal: React.FC<{ isOpen: boolean; onClose: () => void; imageUrl: string }> = ({ isOpen, onClose, imageUrl }) => {
  if (!isOpen) return null;
  return (
    <div id="image-preview-modal" className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-10" onClick={onClose}>
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl"></div>
      <div className="relative max-w-full max-h-full flex items-center justify-center animate-in zoom-in duration-300">
        <button 
          id="preview-modal-close-btn"
          onClick={onClose} 
          className="absolute -top-12 right-0 sm:-right-12 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-all"
        >
          <X className="w-5 h-5" />
        </button>
        <img 
          src={imageUrl} 
          className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl" 
          alt="Preview" 
          onClick={(e) => e.stopPropagation()} 
        />
      </div>
    </div>
  );
};

export default function App() {
  const [productInfo, setProductInfo] = useState('');
  const [productImages, setProductImages] = useState<string[]>([]);
  const [result, setResult] = useState<MarketingResult | null>(null);
  const [selectedConceptIndex, setSelectedConceptIndex] = useState<number>(0);
  const [generatedImages, setGeneratedImages] = useState<Record<number, string[]>>({});
  const [isGeneratingPack, setIsGeneratingPack] = useState(false);
  const [isSlotLoading, setIsSlotLoading] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<'guidelines' | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [quotaStatus, setQuotaStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [hasServerKey, setHasServerKey] = useState<boolean>(true);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkServerStatus();
  }, []);

  const checkServerStatus = async () => {
    setQuotaStatus('checking');
    try {
      const health = await checkHealth();
      setHasServerKey(health.hasKey);
      if (health.hasKey) {
        const isValid = await checkQuota();
        setQuotaStatus(isValid ? 'valid' : 'invalid');
      } else {
        setQuotaStatus('invalid');
      }
    } catch {
      setQuotaStatus('invalid');
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    files.slice(0, 5 - productImages.length).forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') setProductImages(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleGeneratePack = async () => {
    if (!productInfo.trim()) return;
    setIsGeneratingPack(true);
    setError(null);
    try {
      const data = await generateShopeePack(productInfo, productImages.length);
      setResult(data);
      setSelectedConceptIndex(0);
      showToast('Đã khởi tạo bộ kế hoạch 8 slide thành công!');
    } catch (err: any) {
      const is503 = err.message?.includes("503") || err.message?.includes("overloaded");
      setError(is503 ? 'Máy chủ AI đang quá tải. Đang thử lại tự động...' : (err.message || 'Lỗi khởi tạo Artboard. Vui lòng thử lại.'));
    } finally {
      setIsGeneratingPack(false);
    }
  };

  const handleGenerateVisual = async (conceptIndex: number) => {
    if (!result) return;

    setError(null);
    const concept = result.concepts[conceptIndex];
    const textToOverlay = concept.marketingLines.join('\n');
    
    try {
      setIsSlotLoading(prev => ({ ...prev, [`${conceptIndex}-0`]: true }));
      const v1 = await generateConceptImage(concept.imagePrompt, productImages, textToOverlay, concept.type, 0);
      setGeneratedImages(prev => ({ 
        ...prev, 
        [conceptIndex]: [v1, ...(prev[conceptIndex]?.slice(1) || [])] 
      }));
      setIsSlotLoading(prev => ({ ...prev, [`${conceptIndex}-0`]: false }));

      setIsSlotLoading(prev => ({ ...prev, [`${conceptIndex}-1`]: true }));
      const v2 = await generateConceptImage(concept.imagePrompt, productImages, textToOverlay, concept.type, 1);
      setGeneratedImages(prev => ({ 
        ...prev, 
        [conceptIndex]: [prev[conceptIndex]?.[0] || v1, v2] 
      }));
      setIsSlotLoading(prev => ({ ...prev, [`${conceptIndex}-1`]: false }));
      showToast('Đã hoàn tất kết xuất 2 phụ bản hình ảnh Studio!');
    } catch (err: any) {
      console.error(err);
      const is503 = err.message?.includes("503") || err.message?.includes("overloaded");
      setError(is503 ? 'Máy chủ kết xuất đang bận. Đang thực hiện thử lại...' : (err.message || 'Lỗi tạo hình ảnh visual. Vui lòng thử lại.'));
      setIsSlotLoading({});
    }
  };

  const copyToClipboard = (text: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedPrompt(true);
      showToast('Đã sao chép prompt nghệ thuật vào clipboard!');
      setTimeout(() => setCopiedPrompt(false), 2500);
    }
  };

  const downloadImage = (imageUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Đã bắt đầu tải xuống: ${filename}`);
  };

  const currentConcept = result?.concepts[selectedConceptIndex];
  const conceptImages = generatedImages[selectedConceptIndex] || [];

  return (
    <div id="app-root" className="min-h-screen bg-[#fcfcf7] text-slate-800 font-bevietnam selection:bg-lemon-soft selection:text-black">
      {/* Toast Notification */}
      {toastMessage && (
        <div id="app-toast" className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-semibold px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200 border border-slate-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <header id="app-header" className="bg-white/80 backdrop-blur-md border-b border-gray-100 py-5 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 flex justify-between items-center">
          <div id="brand-logo" className="flex flex-col items-start group cursor-default">
            <span className="font-manrope text-2xl font-extrabold tracking-[0.2em] text-black uppercase leading-none transition-all group-hover:tracking-[0.25em]">Desembre</span>
            <span className="font-manrope text-[10px] uppercase tracking-[0.5em] text-lemon font-bold mt-1.5 opacity-90">Studio Director AI</span>
          </div>
          <div className="flex gap-4 sm:gap-6 items-center">
            <div id="quota-indicator" className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-50 border border-gray-100">
              <div className={`w-2.5 h-2.5 rounded-full ${
                quotaStatus === 'valid' ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]" : 
                quotaStatus === 'invalid' ? "bg-red-500" : 
                quotaStatus === 'checking' ? "bg-amber-500 animate-pulse" : "bg-gray-300"
              }`} />
              <span className="font-manrope text-[10px] uppercase tracking-wider font-bold text-slate-500">
                {quotaStatus === 'valid' ? "Studio: Sẵn sàng" : 
                 quotaStatus === 'invalid' ? "Server: Đang kết nối" : 
                 quotaStatus === 'checking' ? "Kiểm tra..." : "Sẵn sàng"}
              </span>
            </div>

            <button 
              id="guidelines-button"
              onClick={() => setActiveModal('guidelines')} 
              className="font-manrope text-[11px] font-extrabold uppercase tracking-widest text-slate-600 hover:text-black transition-all flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-gray-100"
            >
              <BookOpen className="w-4 h-4 text-lemon" />
              <span className="hidden sm:inline">Chỉ dẫn Nghệ thuật</span>
            </button>
          </div>
        </div>
      </header>

      <main id="app-main-content" className="max-w-7xl mx-auto px-6 sm:px-8 py-10">
        {error && (
          <div id="error-banner" className="mb-8 p-6 bg-red-50 border border-red-100 text-red-700 rounded-3xl flex items-center gap-4 animate-in slide-in-from-top-4">
            <AlertCircle className="w-6 h-6 text-red-500 shrink-0" />
            <p className="text-sm font-semibold flex-1">{error}</p>
            <button 
              id="dismiss-error-btn"
              onClick={() => setError(null)} 
              className="w-8 h-8 rounded-full hover:bg-red-100 flex items-center justify-center text-red-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Form & Concept Selector */}
          <div className="lg:col-span-4 space-y-8">
            <section id="campaign-input-section" className="bg-white p-8 sm:p-10 rounded-[2.5rem] shadow-xl border border-gray-100">
              <h2 className="font-manrope text-xl font-bold mb-6 flex items-center gap-3 text-slate-900">
                <div className="w-9 h-9 rounded-2xl bg-lemon-soft flex items-center justify-center">
                  <Microscope className="w-5 h-5 text-lemon" />
                </div>
                Dữ liệu Chiến dịch
              </h2>
              <div className="space-y-6">
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <label className="font-manrope text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block">Ảnh tham chiếu</label>
                    <span className="font-manrope text-[10px] font-bold text-lemon bg-lemon-soft px-2.5 py-0.5 rounded-full">{productImages.length}/5</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {productImages.map((img, idx) => (
                      <div key={idx} id={`ref-img-card-${idx}`} className="relative aspect-square rounded-2xl bg-gray-50 border border-gray-100 overflow-hidden group hover:border-lemon transition-colors">
                        <img src={img} className="w-full h-full object-contain p-2" alt="Reference" />
                        <button 
                          id={`delete-ref-img-${idx}`}
                          onClick={() => setProductImages(prev => prev.filter((_, i) => i !== idx))} 
                          className="absolute inset-0 bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    ))}
                    {productImages.length < 5 && (
                      <button 
                        id="upload-ref-image-btn"
                        onClick={() => fileInputRef.current?.click()} 
                        className="aspect-square rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 hover:bg-white hover:border-lemon transition-all flex flex-col items-center justify-center gap-1.5 group p-2"
                      >
                        <Upload className="w-5 h-5 text-gray-400 group-hover:text-lemon transition-colors" />
                        <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider">Tải lên</span>
                      </button>
                    )}
                  </div>
                  <input 
                    id="hidden-file-input"
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    multiple 
                    accept="image/*" 
                    onChange={handleImageUpload} 
                  />
                </div>

                <div>
                  <label className="font-manrope text-[11px] font-extrabold text-gray-500 uppercase tracking-widest mb-3 block">Bối cảnh Marketing</label>
                  <textarea 
                    id="product-info-textarea"
                    className="w-full h-36 p-5 bg-gray-50 border border-gray-100 focus:bg-white focus:ring-2 focus:ring-lemon focus:outline-none rounded-3xl text-sm leading-relaxed placeholder:text-gray-400 resize-none font-bevietnam font-medium transition-all" 
                    placeholder="Nhập tên sản phẩm, công dụng, thành phần chính, đối tượng da mục tiêu..." 
                    value={productInfo} 
                    onChange={(e) => setProductInfo(e.target.value)} 
                  />
                </div>

                <Button 
                  id="generate-pack-button"
                  className="w-full py-5 font-manrope uppercase tracking-[0.2em] text-xs font-bold shadow-xl" 
                  onClick={handleGeneratePack} 
                  isLoading={isGeneratingPack}
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  Phân tích & Lập Kế hoạch
                </Button>
              </div>
            </section>
            
            {result && (
              <div id="concept-list-container" className="space-y-2.5 animate-in fade-in duration-500">
                <p className="font-manrope text-[11px] font-extrabold text-gray-400 uppercase tracking-[0.3em] px-3">
                  Luồng Thiết kế ({result.concepts.length} Slides)
                </p>
                {result.concepts.map((concept, idx) => (
                  <button 
                    key={idx} 
                    id={`concept-item-${idx}`}
                    onClick={() => setSelectedConceptIndex(idx)} 
                    className={`w-full group flex items-center gap-4 p-4 sm:p-5 rounded-[1.8rem] transition-all text-left border ${
                      selectedConceptIndex === idx 
                        ? 'bg-white border-lemon shadow-lg ring-1 ring-lemon/30' 
                        : 'bg-white/60 hover:bg-white border-transparent hover:border-gray-200 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold font-manrope shrink-0 transition-all ${
                      selectedConceptIndex === idx ? 'bg-black text-white' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {idx + 1}
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <p className="font-manrope text-[13px] font-bold text-gray-900 truncate">{concept.title}</p>
                      <p className="font-manrope text-[9px] uppercase font-bold text-lemon tracking-[0.2em] mt-0.5 opacity-90">{concept.type}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Studio Artboard & Visuals */}
          <div className="lg:col-span-8">
            {currentConcept ? (
              <div id="artboard-details" className="grid grid-cols-1 xl:grid-cols-2 gap-10 animate-in fade-in slide-in-from-right-6 duration-500">
                {/* Visual Preview Side */}
                <div className="space-y-8">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {[0, 1].map((i) => {
                      const isLoading = isSlotLoading[`${selectedConceptIndex}-${i}`];
                      return (
                        <div 
                          key={i} 
                          id={`visual-slot-${selectedConceptIndex}-${i}`}
                          className="bg-white p-3.5 rounded-[2.5rem] shadow-xl border border-gray-100 aspect-square relative overflow-hidden group"
                        >
                          {conceptImages[i] ? (
                            <>
                              <img 
                                src={conceptImages[i]} 
                                className="w-full h-full object-cover rounded-[2rem] cursor-zoom-in hover:opacity-95 transition-opacity" 
                                alt={`Phụ bản ${i+1}`} 
                                onClick={() => setPreviewImageUrl(conceptImages[i])}
                              />
                              <div className="absolute top-5 right-5 bg-black/90 px-3 py-1.5 rounded-full text-[8px] text-white font-bold uppercase tracking-widest font-manrope shadow-2xl backdrop-blur-md flex items-center gap-1.5 pointer-events-none">
                                <span className="w-1.5 h-1.5 rounded-full bg-lemon shadow-[0_0_8px_#FFF700]"></span>
                                Studio V{i+1}
                              </div>
                              <button 
                                id={`download-visual-${selectedConceptIndex}-${i}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  downloadImage(conceptImages[i], `desembre-${currentConcept.type.toLowerCase()}-v${i+1}.png`);
                                }}
                                className="absolute bottom-5 right-5 w-10 h-10 bg-white/95 rounded-full shadow-lg flex items-center justify-center text-slate-800 hover:scale-110 active:scale-95 transition-all z-10 hover:bg-lemon-soft"
                                title="Tải xuống hình ảnh"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gray-50/70 rounded-[2rem] border-2 border-dashed border-gray-200 transition-colors group-hover:bg-white group-hover:border-lemon/40">
                              <FlaskConical className="w-10 h-10 text-gray-300 mb-3" />
                              <p className="font-manrope text-[9px] text-gray-400 font-bold uppercase tracking-[0.3em] text-center leading-relaxed">
                                Phụ bản {i+1}<br/>Trống
                              </p>
                            </div>
                          )}
                          {isLoading && (
                            <div className="absolute inset-0 bg-white/95 backdrop-blur-md flex flex-col items-center justify-center z-30 p-4">
                              <div className="relative w-12 h-12 flex items-center justify-center mb-4">
                                <div className="absolute inset-0 border-2 border-lemon-soft border-t-lemon rounded-full animate-spin"></div>
                                <Sparkles className="w-5 h-5 text-lemon animate-pulse" />
                              </div>
                              <p className="font-manrope text-[9px] font-extrabold uppercase tracking-[0.4em] text-slate-800 text-center">Đang Kết xuất...</p>
                              <p className="text-[8px] text-slate-400 mt-1 font-medium">Phong cách Clinical Elite</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  
                  <Button 
                    id="render-visuals-btn"
                    variant="primary" 
                    className="w-full py-5 shadow-xl font-manrope uppercase tracking-[0.25em] text-xs font-bold" 
                    onClick={() => handleGenerateVisual(selectedConceptIndex)} 
                    isLoading={Object.values(isSlotLoading).some(Boolean)}
                  >
                    <Sparkles className="w-4 h-4 mr-2 text-lemon" />
                    Kết xuất Hình ảnh Studio (2 Phụ bản)
                  </Button>

                  <div id="art-advice-box" className="bg-white p-7 rounded-[2.5rem] border border-gray-100 shadow-sm">
                    <h4 className="font-manrope text-[10px] uppercase font-black text-slate-400 tracking-[0.3em] mb-2.5 flex items-center gap-2">
                      <Quote className="w-3.5 h-3.5 text-lemon" /> Chỉ đạo Nghệ thuật
                    </h4>
                    <p className="text-[13px] text-slate-700 leading-relaxed font-bevietnam italic">"{currentConcept.visualAdvice}"</p>
                  </div>
                </div>

                {/* Content & Typography Side */}
                <div className="space-y-8">
                  <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm space-y-6">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                      <h3 className="font-manrope text-[12px] font-black text-gray-500 uppercase tracking-[0.3em] flex items-center gap-2">
                        <Layers className="w-4 h-4 text-lemon" /> Cấu trúc Nội dung
                      </h3>
                      <span className="text-[9px] font-bold text-gray-400 uppercase font-mono">Slide {selectedConceptIndex + 1}/8</span>
                    </div>

                    <div className="space-y-5">
                      {currentConcept.marketingLines.map((line, lIdx) => (
                        <div key={lIdx} className="space-y-1.5">
                          <label className={`font-manrope text-[9px] font-bold uppercase tracking-[0.2em] block ${lIdx === 0 ? 'text-lemon' : 'text-slate-400'}`}>
                            {lIdx === 0 ? 'Cấp 1: Tiêu đề chính' : lIdx === 1 ? 'Cấp 2: Tiêu đề phụ' : `Cấp 3: Sticker / Điểm nhấn ${lIdx - 1}`}
                          </label>
                          <textarea 
                            id={`marketing-line-${selectedConceptIndex}-${lIdx}`}
                            rows={2} 
                            className="w-full bg-gray-50 hover:bg-white focus:bg-white px-4 py-3 rounded-2xl border border-gray-200 text-[13px] font-medium focus:ring-2 focus:ring-lemon focus:outline-none transition-all font-bevietnam" 
                            value={line}
                            onChange={(e) => {
                               const newRes = {...result!};
                               newRes.concepts[selectedConceptIndex].marketingLines[lIdx] = e.target.value;
                               setResult(newRes);
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-950 p-7 rounded-[2.5rem] text-slate-300 border border-slate-900 shadow-xl space-y-4">
                    <div className="flex justify-between items-center">
                       <h3 className="font-manrope text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] flex items-center gap-2">
                         <Sliders className="w-3.5 h-3.5 text-lemon" /> Prompt Nghệ thuật AI
                       </h3>
                       <button 
                         id="copy-prompt-btn"
                         onClick={() => copyToClipboard(currentConcept.imagePrompt)} 
                         className="text-[10px] font-bold text-lemon uppercase tracking-wider hover:text-white transition-colors flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-full"
                       >
                         {copiedPrompt ? (
                           <>
                             <Check className="w-3.5 h-3.5 text-emerald-400" />
                             <span className="text-emerald-400">Đã chép</span>
                           </>
                         ) : (
                           <>
                             <Copy className="w-3.5 h-3.5" />
                             <span>Sao chép</span>
                           </>
                         )}
                       </button>
                    </div>
                    <textarea 
                      id="art-prompt-editor"
                      className="w-full bg-slate-900 p-4 rounded-2xl text-[11px] text-slate-300 font-mono leading-relaxed h-36 overflow-y-auto custom-scrollbar border border-white/10 focus:ring-1 focus:ring-lemon outline-none resize-none"
                      value={currentConcept.imagePrompt}
                      onChange={(e) => {
                         const newRes = {...result!};
                         newRes.concepts[selectedConceptIndex].imagePrompt = e.target.value;
                         setResult(newRes);
                      }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div id="empty-state-artboard" className="min-h-[520px] flex flex-col items-center justify-center text-center p-12 bg-white rounded-[3rem] border border-gray-100 shadow-sm relative overflow-hidden">
                <div className="w-20 h-20 rounded-3xl bg-lemon-soft flex items-center justify-center mb-6 shadow-inner">
                  <Sparkles className="w-10 h-10 text-lemon" />
                </div>
                <div className="font-manrope text-4xl sm:text-5xl font-black tracking-[0.2em] mb-3 text-black uppercase opacity-90">Desembre</div>
                <h3 className="font-manrope text-sm font-extrabold tracking-[0.4em] uppercase text-lemon mb-4">Scientific Botanical Skincare</h3>
                <p className="text-gray-500 max-w-md text-sm font-medium leading-relaxed">
                  Nhập thông tin sản phẩm và tải ảnh bao bì để Studio Director AI tự động phân tích và kiến tạo trọn bộ 8 slide Shopee chuẩn Art Director Hàn Quốc.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      <ImagePreviewModal 
        isOpen={!!previewImageUrl} 
        onClose={() => setPreviewImageUrl(null)} 
        imageUrl={previewImageUrl || ''} 
      />

      <Modal 
        id="guidelines-modal"
        isOpen={activeModal === 'guidelines'} 
        onClose={() => setActiveModal(null)} 
        title="Chỉ dẫn Nghệ thuật"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
                {title: 'Hệ lưới Grid System', desc: 'Sử dụng các đường kẻ bạc mảnh để phân chia không gian kỹ thuật y khoa rõ ràng.', icon: Layers},
                {title: 'Medi-Teal Accent', desc: 'Sử dụng màu sắc #00CED1 cho các điểm nhấn quan trọng liên quan đến công nghệ da liễu.', icon: ShieldCheck},
                {title: 'Clinical Lighting', desc: 'Ánh sáng phòng lab trong trẻo, độ tương phản cao làm nổi bật kết cấu dưỡng chất.', icon: FlaskConical},
                {title: 'Molecular Diagram', desc: 'Tích hợp các sơ đồ phân tử tối giản để tăng tính bảo chứng khoa học chuyên sâu.', icon: Microscope}
            ].map(item => {
                const IconComp = item.icon;
                return (
                  <div key={item.title} className="bg-gray-50 p-7 rounded-[2rem] border border-gray-100">
                      <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center mb-4 shadow-sm">
                        <IconComp className="w-5 h-5 text-lemon" />
                      </div>
                      <h5 className="font-manrope font-bold text-slate-900 mb-2 uppercase tracking-wide text-sm">{item.title}</h5>
                      <p className="text-xs text-slate-600 leading-relaxed font-bevietnam">{item.desc}</p>
                  </div>
                );
            })}
        </div>
      </Modal>
      
      <footer id="app-footer" className="max-w-7xl mx-auto px-6 sm:px-8 py-10 border-t border-gray-100 opacity-60 text-center md:text-left flex flex-col md:flex-row justify-between gap-4">
          <div>
              <span className="font-manrope text-base font-black tracking-[0.3em] text-black uppercase">Desembre</span>
              <p className="text-[10px] uppercase font-bold tracking-[0.25em] mt-1 text-slate-600">Scientific Botanical Skincare | Lab + Botanical Fusion</p>
          </div>
          <p className="font-manrope text-[10px] text-gray-500 uppercase tracking-[0.2em] font-semibold">
            © Hyunjin C&T Co., Ltd. Seoul, Korea
          </p>
      </footer>
    </div>
  );
}
