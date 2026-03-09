import { Database, TrendingUp, AlertTriangle, Lightbulb, Box, FileText, Lock } from 'lucide-react';

export default function Features() {
  return (
    <div className="pt-24 pb-20 bg-surface min-h-screen">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header / Title Block */}
        <div className="bg-white industrial-border p-8 mb-12 shadow-[8px_8px_0px_#111111] relative">
          <div className="absolute top-0 right-8 w-16 h-8 bg-barcode opacity-70"></div>
          
          <div className="flex items-center gap-4 mb-6 pt-4 border-t-4 border-structural">
            <div className="w-12 h-12 bg-accent-orange text-white flex items-center justify-center font-heading font-black text-2xl border-2 border-structural">
              M
            </div>
            <div>
              <h1 className="text-4xl md:text-5xl font-heading font-black uppercase tracking-tight">System Modules</h1>
              <p className="font-mono text-xs font-bold tracking-widest uppercase text-structural-light mt-1">Technical Specification Document &gt; V 2.0.4</p>
            </div>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 border-t border-structural/20 mt-6">
            <div>
              <span className="block font-mono text-[10px] text-structural-light font-bold mb-1">CLASSIFICATION</span>
              <span className="font-mono font-bold text-xs uppercase">Restricted</span>
            </div>
            <div>
              <span className="block font-mono text-[10px] text-structural-light font-bold mb-1">STATUS</span>
              <span className="font-mono font-bold text-xs uppercase text-accent-orange">Deployment Ready</span>
            </div>
            <div>
              <span className="block font-mono text-[10px] text-structural-light font-bold mb-1">DOCUMENT ID</span>
              <span className="font-mono font-bold text-xs uppercase">IFX-921</span>
            </div>
            <div>
              <span className="block font-mono text-[10px] text-structural-light font-bold mb-1">PAGES</span>
              <span className="font-mono font-bold text-xs uppercase">01 / 01</span>
            </div>
          </div>
        </div>

        {/* Intelligence Layer */}
        <div className="mb-16">
          <div className="flex items-end gap-4 mb-8 border-b-4 border-structural pb-2">
            <span className="text-6xl font-heading font-black text-structural/20 leading-none">01</span>
            <h2 className="text-3xl font-heading font-black uppercase tracking-tight">Intelligence Layer</h2>
          </div>

          <div className="space-y-6">
            {/* Predict */}
            <div className="industrial-panel p-0 flex flex-col md:flex-row bg-white">
              <div className="bg-structural text-white p-6 md:w-64 flex flex-col justify-between border-b-2 md:border-b-0 md:border-r-2 border-structural shrink-0">
                <TrendingUp className="w-8 h-8 mb-4 text-accent-orange" />
                <div>
                  <span className="font-mono text-[10px] text-structural-light font-bold block mb-1">MOD-IN-01</span>
                  <h3 className="text-xl font-heading font-black uppercase">Sales Predict</h3>
                </div>
              </div>
              <div className="p-6 md:p-8 flex-grow">
                <p className="text-structural font-sans font-medium max-w-2xl mb-6 leading-relaxed">
                  Applies machine learning algorithms (ARIMA, XGBoost) to forecast product demand and predict sales volume with extreme precision based on historical ledgers.
                </p>
                <div className="inline-block px-4 py-2 border-2 border-structural font-mono text-xs font-bold uppercase text-structural bg-surface">
                  Core: XGBoost / LSTM Analysis
                </div>
              </div>
            </div>

            {/* Detect */}
            <div className="industrial-panel p-0 flex flex-col md:flex-row bg-white">
               <div className="bg-structural text-white p-6 md:w-64 flex flex-col justify-between border-b-2 md:border-b-0 md:border-r-2 border-structural shrink-0">
                <AlertTriangle className="w-8 h-8 mb-4 text-accent-orange" />
                <div>
                  <span className="font-mono text-[10px] text-structural-light font-bold block mb-1">MOD-IN-02</span>
                  <h3 className="text-xl font-heading font-black uppercase">Expiry Detect</h3>
                </div>
              </div>
              <div className="p-6 md:p-8 flex-grow">
                <p className="text-structural font-sans font-medium max-w-2xl mb-6 leading-relaxed">
                  Uses predictive analytics to identify products approaching expiration, categorizing urgency to minimize waste proactively.
                </p>
                <div className="inline-block px-4 py-2 border-2 border-structural font-mono text-xs font-bold uppercase text-structural bg-surface">
                  Metric Threshold: Active
                </div>
              </div>
            </div>

            {/* Recommend */}
            <div className="industrial-panel p-0 flex flex-col md:flex-row bg-white">
              <div className="bg-structural text-white p-6 md:w-64 flex flex-col justify-between border-b-2 md:border-b-0 md:border-r-2 border-structural shrink-0">
                <Lightbulb className="w-8 h-8 mb-4 text-accent-orange" />
                <div>
                  <span className="font-mono text-[10px] text-structural-light font-bold block mb-1">MOD-IN-03</span>
                  <h3 className="text-xl font-heading font-black uppercase">Order Engine</h3>
                </div>
              </div>
              <div className="p-6 md:p-8 flex-grow">
                <p className="text-structural font-sans font-medium max-w-2xl mb-6 leading-relaxed">
                  Matrix factorization (SVD) and K-Nearest Neighbors construct a massive user-item relationship mapped to point-of-sale data, driving hyper-personalized cross-selling suggestions.
                </p>
                <div className="inline-block px-4 py-2 border-2 border-structural font-mono text-xs font-bold uppercase text-structural bg-surface">
                  SVD Matrix Filter active
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Operations Layer */}
        <div>
          <div className="flex items-end gap-4 mb-8 border-b-4 border-structural pb-2 mt-20">
            <span className="text-6xl font-heading font-black text-structural/20 leading-none">02</span>
            <h2 className="text-3xl font-heading font-black uppercase tracking-tight">Operations Layer</h2>
          </div>

          <div className="bg-white industrial-border shadow-[8px_8px_0px_#111111]">
            
            {/* OP 1 */}
            <div className="border-b-2 border-structural p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center hover:bg-surface transition-colors">
              <div className="md:col-span-1 flex justify-center">
                <Database className="w-8 h-8 text-structural" />
              </div>
              <div className="md:col-span-3">
                <span className="font-mono text-[10px] text-structural font-bold px-2 py-1 border border-structural mb-2 inline-block">OP-01</span>
                <h4 className="font-heading font-black uppercase text-xl">Smart Billing</h4>
              </div>
              <div className="md:col-span-8 font-sans text-structural font-medium text-sm border-l-2 border-structural pl-6">
                Rapid POS terminal capabilities. Barcode scanning and instant generation of transactional receipts for high-volume environments.
              </div>
            </div>

            {/* OP 2 */}
            <div className="border-b-2 border-structural p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center hover:bg-surface transition-colors">
              <div className="md:col-span-1 flex justify-center">
                <Box className="w-8 h-8 text-structural" />
              </div>
              <div className="md:col-span-3">
                 <span className="font-mono text-[10px] text-structural font-bold px-2 py-1 border border-structural mb-2 inline-block">OP-02</span>
                <h4 className="font-heading font-black uppercase text-xl">Inventory Control</h4>
              </div>
              <div className="md:col-span-8 font-sans text-structural font-medium text-sm border-l-2 border-structural pl-6">
                Complete CRUD module for products. Centralized database ensuring ledger consistency across all local business branches.
              </div>
            </div>

            {/* OP 3 */}
            <div className="border-b-2 border-structural p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center hover:bg-surface transition-colors">
              <div className="md:col-span-1 flex justify-center">
                <FileText className="w-8 h-8 text-structural" />
              </div>
              <div className="md:col-span-3">
                 <span className="font-mono text-[10px] text-structural font-bold px-2 py-1 border border-structural mb-2 inline-block">OP-03</span>
                <h4 className="font-heading font-black uppercase text-xl">PDF Invoicing</h4>
              </div>
              <div className="md:col-span-8 font-sans text-structural font-medium text-sm border-l-2 border-structural pl-6">
                Template-driven, automated generation of standardized business invoices upon transaction completion.
              </div>
            </div>

             {/* OP 4 */}
             <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center bg-accent-orange text-white">
              <div className="md:col-span-1 flex justify-center">
                <Lock className="w-8 h-8 text-white" />
              </div>
              <div className="md:col-span-3">
                 <span className="font-mono text-[10px] text-accent-orange font-bold px-2 py-1 border-2 border-white bg-white mb-2 inline-block">OP-04</span>
                <h4 className="font-heading font-black uppercase text-xl">Auth & Access</h4>
              </div>
              <div className="md:col-span-8 font-sans font-medium text-sm border-l-2 border-white/40 pl-6">
                Hardened authentication architecture powered by Supabase. Strict role-based access control partitioning admin and cashier rights.
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
