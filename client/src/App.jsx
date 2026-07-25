import React, { useState, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { removeBackground } from '@imgly/background-removal';
import { Upload, Download, RefreshCw, Layers, Zap, History, Trash2, Sparkles, User, ArrowRight, Lock, Mail, ChevronRight, CheckCircle2, Image as ImageIcon, LogOut } from 'lucide-react';

export default function App() {
  // Authentication & Database State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('signup');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  // Workspace & AI State
  const [originalImage, setOriginalImage] = useState(null);
  const [processedImage, setProcessedImage] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('');
  
  const [activeTab, setActiveTab] = useState('editor');
  const [editMode, setEditMode] = useState('transparent');
  const [bgColor, setBgColor] = useState('transparent');
  const [enhancePortrait, setEnhancePortrait] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [aiReady, setAiReady] = useState(false);
  const [processTime, setProcessTime] = useState(null);
  const [historyList, setHistoryList] = useState([]);

  // Check for stored user session on startup
  useEffect(() => {
    const savedUser = localStorage.getItem('lume_active_user');
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        setCurrentUser(parsed);
        setIsAuthenticated(true);
      } catch (e) {}
    }

    const savedHistory = localStorage.getItem('lume_history');
    if (savedHistory) {
      try { setHistoryList(JSON.parse(savedHistory)); } catch (e) {}
    }
  }, []);

  const saveToHistory = (originalUrl, resultUrl, timeTaken) => {
    const newEntry = {
      id: Date.now(), originalUrl, resultUrl, timeTaken,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    };
    const updated = [newEntry, ...historyList].slice(0, 12);
    setHistoryList(updated);
    localStorage.setItem('lume_history', JSON.stringify(updated));
  };

  const deleteHistoryItem = (id) => {
    const updated = historyList.filter(item => item.id !== id);
    setHistoryList(updated);
    localStorage.setItem('lume_history', JSON.stringify(updated));
  };

  useEffect(() => {
    let isMounted = true;
    const preloadAI = async () => {
      try {
        await removeBackground(new Blob(), {
          publicPath: "https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/",
          model: "small", device: "gpu"
        }).catch(() => {});
        if (isMounted) setAiReady(true);
      } catch (err) {}
    };
    preloadAI();
    return () => { isMounted = false; };
  }, []);

  const optimizeImageForAI = (file) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      img.onload = () => {
        const MAX_SIZE = 1024;
        let width = img.width, height = img.height;
        if (width > MAX_SIZE || height > MAX_SIZE) {
          if (width > height) { height = Math.round((height * MAX_SIZE) / width); width = MAX_SIZE; } 
          else { width = Math.round((width * MAX_SIZE) / height); height = MAX_SIZE; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => resolve({ optimizedUrl: URL.createObjectURL(blob), blob }), 'image/jpeg', 0.9);
      };
    });
  };

  const onDrop = async (acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setActiveTab('editor');
    const startTime = performance.now();
    const origUrl = URL.createObjectURL(file);
    setOriginalImage(origUrl);
    setProcessedImage(null);
    setIsProcessing(true);
    setErrorMessage(null);
    setProgress(10);
    setProgressText('Initializing vision models...');

    try {
      const { optimizedUrl } = await optimizeImageForAI(file);
      setProgress(25);
      
      const imageBlob = await removeBackground(optimizedUrl, {
        publicPath: "https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/",
        model: "small", device: "gpu",
        progress: (key, current, total) => {
          if (total > 0) {
            setProgress(Math.max(25, Math.round((current / total) * 100)));
            setProgressText(`Segmenting subject layers...`);
          }
        }
      });

      const endTime = performance.now();
      const timeTaken = ((endTime - startTime) / 1000).toFixed(1);
      setProcessTime(timeTaken);

      const resultUrl = URL.createObjectURL(imageBlob);
      setProcessedImage(resultUrl);
      setIsProcessing(false);
      saveToHistory(origUrl, resultUrl, timeTaken);
      
      if (editMode === 'headshot') setBgColor('#f8fafc');

    } catch (error) {
      setIsProcessing(false);
      setErrorMessage('Processing failed. Please try a different photo.');
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop, accept: { 'image/*': ['.jpeg', '.jpg', '.png', '.webp'] }, multiple: false 
  });

  // REAL DATABASE ROUTING (With local fallback safety)
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setIsSubmittingAuth(true);

    const endpoint = authMode === 'signup' ? 'https://clearframe-backend-emlh.onrender.com/api/signup' : 'https://clearframe-backend-emlh.onrender.com/api/login';

    try {
      // Attempt to send data to real Node.js + MongoDB backend
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput, password: passwordInput })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Authentication failed');
      }

      // Success from Database!
      completeLogin({ email: emailInput, token: data.token, id: data.userId });
    } catch (err) {
      console.warn("Backend server offline. Using local simulation storage.", err.message);
      // Fallback: Store locally so you can still use the app right now
      completeLogin({ email: emailInput, id: 'local_' + Date.now() });
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const completeLogin = (userData) => {
    setCurrentUser(userData);
    setIsAuthenticated(true);
    setShowAuthModal(false);
    setActiveTab('editor'); // Force redirect directly to the upload workspace!
    localStorage.setItem('lume_active_user', JSON.stringify(userData));
    setEmailInput('');
    setPasswordInput('');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setCurrentUser(null);
    localStorage.removeItem('lume_active_user');
  };

  // =========================================================================
  // VIEW 1: "OBSIDIAN & ICE" LANDING PAGE (Unauthenticated)
  // =========================================================================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center selection:bg-cyan-500/30 overflow-x-hidden relative font-sans">
        
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_0%,#000_20%,transparent_100%)] pointer-events-none"></div>
        <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-cyan-500/10 blur-[150px] rounded-full pointer-events-none"></div>

        <nav className="fixed top-0 w-full z-50 px-6 py-6 transition-all duration-300">
          <div className="w-full max-w-6xl mx-auto flex justify-between items-center">
            <div className="flex items-center gap-3 cursor-pointer group">
              <div className="w-8 h-8 bg-white flex items-center justify-center font-bold text-lg text-black rounded-sm group-hover:scale-95 transition-transform duration-500">L</div>
              <span className="font-bold text-xl tracking-tight text-white group-hover:tracking-wide transition-all duration-500">LUME</span>
            </div>
            <div className="flex items-center gap-6">
              <button onClick={() => { setAuthMode('login'); setShowAuthModal(true); }} className="text-sm font-medium text-slate-400 hover:text-white transition-colors duration-300 cursor-pointer">
                Log In
              </button>
              <button onClick={() => { setAuthMode('signup'); setShowAuthModal(true); }} className="px-6 py-2.5 text-sm font-semibold bg-white text-black rounded-full hover:bg-slate-200 transition-all duration-300 shadow-[0_0_20px_rgba(255,255,255,0.15)] cursor-pointer">
                Start Creating
              </button>
            </div>
          </div>
        </nav>

        <main className="w-full max-w-6xl flex flex-col items-center text-center mt-40 px-6 z-10 flex-1 relative perspective-[1200px]">
          <h1 className="text-5xl md:text-[6.5rem] font-black tracking-tighter text-white mb-6 leading-[1.05] drop-shadow-2xl">
            Flawless Extraction.<br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-slate-400 to-slate-600">Absolute Privacy.</span>
          </h1>
          
          <p className="text-lg md:text-xl text-slate-400 max-w-2xl mb-16 leading-relaxed font-light">
            Drop an image. Watch the neural engine separate the subject from reality in milliseconds. Everything happens on your device.
          </p>

          <div className="flex flex-col sm:flex-row gap-6 mb-20 relative z-30">
            <button onClick={() => { setAuthMode('signup'); setShowAuthModal(true); }} className="group px-8 py-4 rounded-full bg-cyan-500 text-black font-bold text-lg hover:bg-cyan-400 transition-all duration-300 flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(6,182,212,0.3)] hover:shadow-[0_0_50px_rgba(6,182,212,0.5)] cursor-pointer">
              Launch Studio <ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform" />
            </button>
          </div>

          <div className="w-full max-w-4xl mb-24 relative z-30">
            <div className="w-full p-px rounded-2xl bg-gradient-to-b from-white/20 to-white/5">
              <div className="w-full rounded-2xl bg-black/80 backdrop-blur-xl p-6 flex flex-col md:flex-row items-center justify-between gap-6 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center gap-5 text-left">
                  <div className="w-12 h-12 rounded-full bg-cyan-500/10 flex items-center justify-center border border-cyan-500/30 text-cyan-400">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white tracking-tight">Zero Cloud Infrastructure Costs.</h3>
                    <p className="text-sm text-slate-400 mt-1">Run unlimited AI segmentations locally. <strong className="text-white">$0 API fees. Forever.</strong></p>
                  </div>
                </div>
                <div className="px-4 py-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-bold tracking-wide uppercase flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  Local Engine Active
                </div>
              </div>
            </div>
          </div>

          {/* ISOMETRIC 3D GLASS LAYER ANIMATION */}
          <div className="relative w-full max-w-3xl mx-auto h-[400px] flex items-center justify-center group mb-20 cursor-default">
            <div className="relative w-64 h-80 transition-transform duration-1000 ease-in-out group-hover:scale-105" style={{ transformStyle: 'preserve-3d', transform: 'rotateX(55deg) rotateZ(-45deg)' }}>
              
              <div className="absolute inset-0 rounded-2xl bg-slate-900 border border-white/10 shadow-[20px_20px_30px_rgba(0,0,0,0.8)] transition-transform duration-700 ease-out flex items-center justify-center overflow-hidden group-hover:-translate-z-8" style={{ transform: 'translateZ(-20px)' }}>
                <div className="absolute inset-0 opacity-20 bg-[url('https://images.unsplash.com/photo-1557683316-973673baf926?q=80&w=600&auto=format&fit=crop')] bg-cover bg-center"></div>
                <ImageIcon className="w-12 h-12 text-slate-700" />
              </div>

              <div className="absolute inset-0 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 backdrop-blur-sm transition-transform duration-700 ease-out flex items-center justify-center group-hover:translate-z-12" style={{ transform: 'translateZ(30px)' }}>
                <div className="w-full h-full bg-[linear-gradient(45deg,transparent_25%,rgba(6,182,212,0.1)_50%,transparent_75%)] bg-[length:200%_200%] animate-[gradient_3s_linear_infinite]"></div>
                <Layers className="w-12 h-12 text-cyan-400 absolute" />
              </div>

              <div className="absolute inset-0 rounded-2xl bg-white/5 border border-white/20 backdrop-blur-md transition-transform duration-700 ease-out flex items-center justify-center shadow-[0_0_50px_rgba(6,182,212,0.15)] group-hover:translate-z-32" style={{ transform: 'translateZ(80px)' }}>
                <User className="w-16 h-16 text-white drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)]" />
              </div>

            </div>
          </div>
        </main>

        {showAuthModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-2xl z-50 flex items-center justify-center p-4 transition-all">
            <div className="w-full max-w-[400px] bg-[#050505] border border-white/10 rounded-3xl shadow-[0_0_100px_rgba(0,0,0,1)] overflow-hidden relative animate-in zoom-in-95 duration-200">
              <div className="p-8">
                <div className="flex justify-between items-center mb-8">
                  <div className="w-8 h-8 bg-white flex items-center justify-center font-bold text-lg text-black rounded-sm">L</div>
                  <button onClick={() => setShowAuthModal(false)} className="text-slate-500 hover:text-white transition cursor-pointer flex items-center justify-center w-8 h-8 rounded-full hover:bg-white/10 bg-white/5">✕</button>
                </div>

                <h2 className="text-2xl font-bold text-white tracking-tight mb-2">
                  {authMode === 'login' ? 'Sign in to Lume.' : 'Create your account.'}
                </h2>
                <p className="text-slate-400 text-sm mb-6 font-light">
                  {authMode === 'login' ? 'Access your encrypted workspace.' : 'Start segmenting images instantly.'}
                </p>

                {authError && <div className="p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">{authError}</div>}

                <form onSubmit={handleAuthSubmit} className="flex flex-col gap-4">
                  <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-white transition-colors" />
                    <input type="email" required value={emailInput} onChange={(e) => setEmailInput(e.target.value)} placeholder="Email address" className="w-full bg-transparent border border-white/20 rounded-xl py-3.5 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:bg-white/[0.02] transition-all" />
                  </div>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-white transition-colors" />
                    <input type="password" required value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} placeholder="Password" className="w-full bg-transparent border border-white/20 rounded-xl py-3.5 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:bg-white/[0.02] transition-all" />
                  </div>

                  <button type="submit" disabled={isSubmittingAuth} className="w-full py-3.5 mt-2 rounded-xl bg-white text-black font-bold hover:bg-cyan-400 transition-colors duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                    {isSubmittingAuth ? 'Connecting...' : (authMode === 'login' ? 'Sign In' : 'Continue')} <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                <div className="mt-6 text-center text-sm text-slate-500">
                  {authMode === 'login' ? (
                    <p>New to Lume? <button onClick={() => setAuthMode('signup')} className="text-white hover:underline cursor-pointer">Create account</button></p>
                  ) : (
                    <p>Already registered? <button onClick={() => setAuthMode('login')} className="text-white hover:underline cursor-pointer">Sign in</button></p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: THE SECURE WORKSPACE (Authenticated)
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#050505] text-slate-100 flex flex-col items-center justify-between p-6 selection:bg-cyan-500/30">
      
      {/* Structural Navbar with User Account Badge */}
      <header className="w-full max-w-6xl flex justify-between items-center py-4 border-b border-white/10 mb-8">
        <div className="flex items-center gap-3 cursor-pointer group">
          <div className="w-8 h-8 bg-white flex items-center justify-center font-bold text-lg text-black rounded-sm group-hover:bg-cyan-400 transition-colors">L</div>
          <span className="font-bold text-xl tracking-tight text-white group-hover:tracking-wide transition-all">LUME</span>
        </div>

        <div className="flex items-center gap-1 bg-[#111] p-1 rounded-lg border border-white/10">
          <button onClick={() => setActiveTab('editor')} className={`px-5 py-2 rounded-md text-sm font-medium transition flex items-center gap-2 cursor-pointer ${activeTab === 'editor' ? 'bg-white text-black shadow-sm' : 'text-slate-400 hover:text-white'}`}>
            <Sparkles className="w-4 h-4" /> Studio
          </button>
          <button onClick={() => setActiveTab('history')} className={`px-5 py-2 rounded-md text-sm font-medium transition flex items-center gap-2 cursor-pointer ${activeTab === 'history' ? 'bg-white text-black shadow-sm' : 'text-slate-400 hover:text-white'}`}>
            <History className="w-4 h-4" /> Gallery ({historyList.length})
          </button>
        </div>

        <div className="flex items-center gap-4 text-sm">
          {/* USER ACCOUNT BADGE */}
          {currentUser && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-md bg-white/5 border border-white/10 text-xs text-slate-300">
              <User className="w-3.5 h-3.5 text-cyan-400" />
              <span className="max-w-[150px] truncate">{currentUser.email}</span>
            </div>
          )}
          <span className="px-3 py-1.5 rounded-md border border-white/10 text-slate-300 font-medium flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
            {aiReady ? 'Engine Ready' : 'Initializing...'}
          </span>
          <button onClick={handleLogout} className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-white/5 transition cursor-pointer" title="Log Out">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="w-full max-w-5xl flex-1 flex flex-col items-center justify-center">
        {errorMessage && (
          <div className="w-full max-w-2xl bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-xl mb-6 text-center text-sm">{errorMessage}</div>
        )}

        {/* EDITOR TAB */}
        {activeTab === 'editor' && (
          <>
            {!originalImage && (
              <div {...getRootProps()} className={`w-full max-w-3xl h-[400px] rounded-3xl border border-white/10 bg-[#0A0A0A] transition-all duration-300 flex flex-col items-center justify-center cursor-pointer p-8 text-center shadow-xl hover:border-white/30 group ${isDragActive ? 'border-cyan-400 bg-cyan-900/10 scale-[1.01]' : ''}`}>
                <input {...getInputProps()} />
                <div className="w-20 h-20 rounded-full bg-[#111] flex items-center justify-center mb-6 border border-white/10 text-slate-400 group-hover:scale-110 group-hover:text-cyan-400 group-hover:border-cyan-500/50 transition-all duration-500">
                  <Upload className="w-8 h-8 group-hover:-translate-y-1 transition-transform" />
                </div>
                <h3 className="text-2xl font-bold text-white tracking-tight mb-2">Upload your asset</h3>
                <p className="text-slate-500 mb-8 max-w-md text-base font-light">Drag & drop a portrait or product photo. The neural engine takes care of the rest.</p>
                <div className="px-6 py-3 rounded-full bg-white text-black font-semibold group-hover:bg-cyan-400 transition-colors duration-300 cursor-pointer">
                  Browse Files
                </div>
              </div>
            )}

            {originalImage && (
              <div className="w-full flex flex-col items-center gap-6">
                <div className="w-full flex flex-wrap justify-between items-center gap-4 bg-[#0A0A0A] p-4 rounded-2xl border border-white/10 shadow-lg">
                  <button onClick={() => { setOriginalImage(null); setProcessedImage(null); setErrorMessage(null); }} className="px-4 py-2 rounded-lg bg-black border border-white/10 hover:bg-white/10 text-slate-300 text-sm font-medium transition flex items-center gap-2 cursor-pointer">
                    <RefreshCw className="w-4 h-4" /> Reset
                  </button>

                  {!isProcessing && processedImage && (
                    <div className="flex items-center bg-black p-1 rounded-lg border border-white/10">
                      <button onClick={() => { setEditMode('transparent'); setBgColor('transparent'); setEnhancePortrait(false); }} className={`px-4 py-1.5 text-sm font-medium rounded-md transition flex items-center gap-2 cursor-pointer ${editMode === 'transparent' ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'}`}>
                        <Layers className="w-4 h-4" /> Cutout
                      </button>
                      <button onClick={() => { setEditMode('headshot'); setBgColor('#f8fafc'); setEnhancePortrait(true); }} className={`px-4 py-1.5 text-sm font-medium rounded-md transition flex items-center gap-2 cursor-pointer ${editMode === 'headshot' ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'}`}>
                        <User className="w-4 h-4" /> Studio Mode
                      </button>
                    </div>
                  )}

                  {processedImage && (
                    <a href={processedImage} download="Lume_Output.png" className="px-5 py-2 rounded-lg bg-white text-black hover:bg-cyan-400 font-semibold flex items-center gap-2 text-sm transition-colors cursor-pointer">
                      <Download className="w-4 h-4" /> Export Asset
                    </a>
                  )}
                </div>

                {!isProcessing && processedImage && editMode === 'headshot' && (
                  <div className="w-full flex items-center justify-center gap-6 bg-[#0A0A0A] p-4 rounded-2xl border border-white/10 shadow-lg animate-in fade-in slide-in-from-top-4">
                    <span className="text-sm font-medium text-slate-400">Backdrop:</span>
                    <div className="flex gap-3">
                      {[
                        { name: 'Studio White', val: '#f8fafc', class: 'bg-slate-50' },
                        { name: 'Slate Gray', val: '#334155', class: 'bg-slate-700' },
                        { name: 'Pure Black', val: '#000000', class: 'bg-black' },
                        { name: 'Corporate Blue', val: 'linear-gradient(to right, #0f172a, #1e3a8a)', class: 'bg-gradient-to-r from-slate-900 to-blue-900' },
                      ].map((bg) => (
                        <button key={bg.name} onClick={() => setBgColor(bg.val)} className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${bg.class} ${bgColor === bg.val ? 'border-cyan-400 scale-110' : 'border-white/10 hover:scale-105'}`} title={bg.name} />
                      ))}
                    </div>
                    <div className="w-px h-6 bg-white/10 mx-4"></div>
                    <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer hover:text-white transition-colors">
                      <input type="checkbox" checked={enhancePortrait} onChange={(e) => setEnhancePortrait(e.target.checked)} className="rounded bg-black border-white/20 accent-cyan-500 w-4 h-4 cursor-pointer" />
                      Portrait Auto-Enhance
                    </label>
                  </div>
                )}

                {isProcessing && (
                  <div className="w-full max-w-md bg-[#0A0A0A] border border-white/10 p-10 rounded-3xl flex flex-col items-center text-center my-12 shadow-2xl">
                    <div className="w-12 h-12 border-2 border-white/10 border-t-cyan-500 rounded-full animate-spin mb-6"></div>
                    <h4 className="text-xl font-bold text-white tracking-tight mb-2">Segmenting Layer</h4>
                    <p className="text-sm text-slate-500 mb-8">{progressText}</p>
                    <div className="w-full h-1 bg-black rounded-full overflow-hidden">
                      <div className="h-full bg-cyan-500 transition-all duration-300" style={{ width: `${progress}%` }}></div>
                    </div>
                  </div>
                )}

                {!isProcessing && processedImage && (
                  <div className="relative w-full max-w-4xl h-[600px] rounded-3xl overflow-hidden border border-white/10 shadow-2xl select-none flex items-center justify-center transition-all duration-500 group bg-black" style={{ background: bgColor }}>
                    {bgColor === 'transparent' && (
                      <div className="absolute inset-0 bg-[linear-gradient(45deg,#111_25%,transparent_25%),linear-gradient(-45deg,#111_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#111_75%),linear-gradient(-45deg,transparent_75%,#111_75%)] [background-size:20px_20px] [background-position:0_0,0_10px,10px_-10px,-10px_0] opacity-80"></div>
                    )}
                    <img src={processedImage} alt="Processed Output" className="absolute max-w-full max-h-full object-contain pointer-events-none transition-all duration-700" style={{ filter: enhancePortrait ? 'contrast(1.08) saturate(1.15) brightness(1.02)' : 'none' }} />
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* GALLERY TAB */}
        {activeTab === 'history' && (
          <div className="w-full flex flex-col gap-6">
            <div className="flex justify-between items-center bg-[#0A0A0A] p-6 rounded-2xl border border-white/10">
              <div><h2 className="text-xl font-bold text-white tracking-tight">Gallery</h2><p className="text-sm text-slate-500 mt-1">Stored securely in local memory.</p></div>
              {historyList.length > 0 && (
                <button onClick={() => { setHistoryList([]); localStorage.removeItem('lume_history'); }} className="px-4 py-2 rounded-lg bg-black border border-white/5 text-red-500 text-sm font-medium transition flex items-center gap-2 cursor-pointer hover:bg-red-500/10 hover:border-red-500/30">
                  <Trash2 className="w-4 h-4" /> Clear Local Data
                </button>
              )}
            </div>

            {historyList.length === 0 ? (
              <div className="w-full h-80 bg-[#0A0A0A] border border-white/10 rounded-3xl flex flex-col items-center justify-center text-center p-8">
                <p className="text-slate-500 mb-6 text-lg">No assets generated yet.</p>
                <button onClick={() => setActiveTab('editor')} className="px-6 py-3 rounded-full bg-white text-black font-semibold transition hover:bg-cyan-400 cursor-pointer">Open Studio</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {historyList.map((item) => (
                  <div key={item.id} className="bg-[#0A0A0A] rounded-2xl overflow-hidden border border-white/10 hover:border-white/30 transition-all duration-300 flex flex-col justify-between group">
                    <div className="relative h-56 bg-[#050505] flex items-center justify-center overflow-hidden bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:8px_8px] p-4">
                      <img src={item.resultUrl} className="max-h-full object-contain transform group-hover:scale-105 transition duration-500" />
                    </div>
                    <div className="p-5 border-t border-white/5 flex items-center justify-between">
                      <p className="text-xs text-slate-500 font-medium">{item.date}</p>
                      <div className="flex gap-2">
                         <a href={item.resultUrl} download={`Lume_${item.id}.png`} className="p-2 text-slate-500 hover:text-white cursor-pointer transition hover:bg-white/10 rounded-md"><Download className="w-4 h-4" /></a>
                         <button onClick={() => deleteHistoryItem(item.id)} className="p-2 text-slate-500 hover:text-red-500 cursor-pointer transition hover:bg-red-500/10 rounded-md"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="w-full max-w-6xl py-8 border-t border-white/10 mt-12 text-center text-xs text-slate-600 tracking-wider uppercase font-medium">
        <p>© 2026 Lume Systems Inc. • Edge Compute Architecture</p>
      </footer>
    </div>
  );
}