import { motion } from 'framer-motion';
import { ArrowRight, TrendingUp, AlertTriangle, Lightbulb, Box } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <div className="bg-white selection:bg-accent-orange selection:text-white">
      
      {/* HERO SECTION */}
      <section className="relative pt-32 pb-20 overflow-hidden industrial-border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            <div className="lg:col-span-7">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
              >
                <div className="inline-flex items-center gap-2 px-3 py-1 industrial-border bg-white mb-8">
                  <span className="w-3 h-3 bg-accent-orange border border-structural"></span>
                  <span className="font-mono text-xs font-bold uppercase tracking-widest text-structural">
                    LOGISTICS OS: VER 2.0.4
                  </span>
                </div>
                
                <h1 className="text-6xl sm:text-7xl lg:text-8xl font-heading font-black leading-[0.9] tracking-tighter uppercase mb-6">
                  Structural <br />
                  <span className="text-structural-light">Inventory</span> <br />
                  Logistics.
                </h1>
                
                <p className="font-sans text-lg sm:text-xl text-structural max-w-xl mb-10 leading-relaxed font-semibold">
                  A high-capacity, ML-assisted management framework for continuous retail operations. Predict demand, eliminate waste, and command your supply chain. 
                </p>
                
                <div className="flex flex-col sm:flex-row gap-4 font-mono text-sm">
                  <Link to="/auth" className="industrial-button-orange text-base">
                    Access Terminal
                    <ArrowRight className="ml-2 w-5 h-5" />
                  </Link>
                  <Link to="/features" className="industrial-button bg-surface text-structural border-2 border-transparent hover:border-structural text-base px-8 py-4">
                    View Manifest
                  </Link>
                </div>
              </motion.div>
            </div>
            
            {/* Tracking / Blueprint Graphic */}
            <div className="lg:col-span-5 hidden lg:block">
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="relative h-[550px] w-full bg-white industrial-border shadow-[12px_12px_0px_#111111] p-6 flex flex-col justify-between"
              >
                {/* Barcode Header */}
                <div className="border-b-2 border-structural pb-4 mb-4">
                  <div className="h-16 w-full bg-barcode mb-2 opacity-80"></div>
                  <div className="flex justify-between font-mono text-[10px] font-bold tracking-widest uppercase">
                    <span>ID: 8092-AXX-19</span>
                    <span>ROUTE: PRIMARY</span>
                  </div>
                </div>
                
                <div className="flex-grow flex flex-col justify-center gap-6">
                  <div className="flex gap-4">
                    <div className="w-16 h-16 bg-structural text-white flex items-center justify-center font-heading font-black text-2xl">
                      01
                    </div>
                    <div>
                      <h4 className="font-heading font-black uppercase text-xl">Capacity Matrix</h4>
                      <p className="font-mono text-xs text-structural-light uppercase">Optimal load distribution checked.</p>
                    </div>
                  </div>
                  
                  <div className="flex gap-4">
                    <div className="w-16 h-16 bg-accent-orange text-white border-2 border-structural flex items-center justify-center font-heading font-black text-2xl">
                      X
                    </div>
                    <div>
                      <h4 className="font-heading font-black uppercase text-xl">Demand Vector</h4>
                      <p className="font-mono text-xs text-structural-light uppercase">Inbound volume prediction verified.</p>
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 border-t-2 border-structural pt-4">
                  <div>
                    <span className="block font-mono text-[10px] text-structural font-bold mb-1">DATA INDEX</span>
                    <span className="font-mono font-black text-xl">VERIFIED</span>
                  </div>
                  <div className="text-right">
                    <span className="block font-mono text-[10px] text-structural font-bold mb-1">STAMP</span>
                    <span className="inline-block w-8 h-8 rounded-full border-4 border-accent-orange"></span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* AI SHOWCASE / DATA REPORTS SECTION */}
      <section className="py-24 bg-structural text-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="mb-16 border-b-2 border-structural-light pb-8">
            <h2 className="font-mono text-accent-orange text-sm font-bold uppercase tracking-widest mb-4">L1 / Core Intelligence</h2>
            <h3 className="text-5xl font-heading font-black tracking-tight uppercase">Data Analysis Reports</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Sales Predict */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-white text-structural border-2 border-white p-8 relative flex flex-col"
            >
              <div className="flex justify-between items-start mb-6">
                <TrendingUp className="w-10 h-10 text-structural" />
                <span className="font-mono text-[10px] font-bold tracking-widest px-2 py-1 bg-structural text-white border-2 border-structural">RPT-01</span>
              </div>
              <h4 className="text-2xl font-heading font-black uppercase mb-4">Sales Prediction</h4>
              <p className="font-sans text-sm font-medium leading-relaxed mb-8 flex-grow">
                Applies machine learning algorithms (ARIMA, XGBoost) to forecast product demand and predict sales volume.
              </p>
              <div className="font-mono text-[10px] border-t-2 border-structural pt-4 font-bold flex justify-between">
                <span>ALG: XGBOOST</span>
                <span>STATUS: ACTIVE</span>
              </div>
            </motion.div>

            {/* Expiry Detect */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-accent-orange text-white border-2 border-accent-orange p-8 relative flex flex-col shadow-[8px_8px_0px_#111111]"
            >
               <div className="flex justify-between items-start mb-6">
                <AlertTriangle className="w-10 h-10 text-white" />
                <span className="font-mono text-[10px] font-bold tracking-widest px-2 py-1 bg-white text-accent-orange border-2 border-white">RPT-02</span>
              </div>
              <h4 className="text-2xl font-heading font-black uppercase mb-4">Expiry Tracking</h4>
              <p className="font-sans text-sm font-medium leading-relaxed mb-8 flex-grow">
                Predictive analytics track products approaching expiration, categorizing urgency to minimize waste proactively.
              </p>
              <div className="font-mono text-[10px] border-t-2 border-white pt-4 font-bold flex justify-between">
                <span>MTRC: VELOCITY</span>
                <span>STATUS: ACTIVE</span>
              </div>
            </motion.div>

            {/* Recommendations */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-white text-structural border-2 border-white p-8 relative flex flex-col"
            >
               <div className="flex justify-between items-start mb-6">
                <Lightbulb className="w-10 h-10 text-structural" />
                <span className="font-mono text-[10px] font-bold tracking-widest px-2 py-1 bg-structural text-white border-2 border-structural">RPT-03</span>
              </div>
              <h4 className="text-2xl font-heading font-black uppercase mb-4">Order Engine</h4>
              <p className="font-sans text-sm font-medium leading-relaxed mb-8 flex-grow">
                Collaborative filtering driving hyper-personalized cross-selling suggestions based on ledger metrics.
              </p>
              <div className="font-mono text-[10px] border-t-2 border-structural pt-4 font-bold flex justify-between">
                <span>MOD: SVD</span>
                <span>STATUS: ACTIVE</span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* OPERATIONS LOGISTICS GRID */}
      <section className="py-24 bg-surface industrial-border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-16 border-b-2 border-structural pb-8">
            <h2 className="font-mono text-structural text-sm font-bold uppercase tracking-widest mb-4">L2 / Operations Layer</h2>
            <h3 className="text-5xl font-heading font-black tracking-tight uppercase">Base Functions</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 md:grid-rows-2 gap-6 h-auto md:h-[600px]">
            
            {/* POS */}
            <div className="industrial-panel md:col-span-2 md:row-span-2 flex flex-col group relative overflow-hidden p-0">
              <div className="h-4 bg-barcode w-full border-b-2 border-structural"></div>
              <div className="p-8 flex-grow flex flex-col">
                <div className="mb-8">
                  <svg viewBox="0 0 200 150" className="w-full max-w-[220px] h-auto text-structural" fill="none" xmlns="http://www.w3.org/2000/svg">
                    {/* POS System Base */}
                    <path d="M20 120 L180 120 L190 140 L10 140 Z" fill="#F3F4F6" stroke="currentColor" strokeWidth="4" strokeLinejoin="round"/>
                    {/* Cash Drawer lines */}
                    <line x1="30" y1="130" x2="170" y2="130" stroke="currentColor" strokeWidth="2"/>
                    <rect x="90" y="125" width="20" height="10" rx="2" stroke="currentColor" strokeWidth="2"/>
                    
                    {/* Monitor Stand */}
                    <path d="M85 120 L85 90 L115 90 L115 120 Z" fill="currentColor"/>
                    
                    {/* Monitor Screen */}
                    <rect x="40" y="20" width="120" height="80" rx="4" fill="#FFFFFF" stroke="currentColor" strokeWidth="4"/>
                    <rect x="50" y="30" width="100" height="60" fill="#F3F4F6" stroke="currentColor" strokeWidth="2"/>
                    {/* UI on Screen */}
                    <rect x="55" y="35" width="40" height="10" fill="currentColor" fillOpacity="0.5"/>
                    <rect x="55" y="50" width="60" height="4" fill="currentColor" fillOpacity="0.3"/>
                    <rect x="55" y="60" width="50" height="4" fill="currentColor" fillOpacity="0.3"/>
                    <rect x="110" y="35" width="35" height="50" fill="currentColor" fillOpacity="0.1"/>

                    {/* Barcode Scanner */}
                    <path d="M170 80 L185 80 L190 95 L165 95 Z" fill="#F3F4F6" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/>
                    <line x1="175" y1="95" x2="180" y2="120" stroke="currentColor" strokeWidth="2"/>
                    {/* Laser */}
                    <line x1="160" y1="85" x2="140" y2="95" stroke="#FF5500" strokeWidth="3" strokeDasharray="4 2"/>

                    {/* Card Reader */}
                    <rect x="15" y="60" width="20" height="40" rx="2" fill="#F3F4F6" stroke="currentColor" strokeWidth="3"/>
                    {/* Card slot */}
                    <line x1="15" y1="70" x2="35" y2="70" stroke="currentColor" strokeWidth="2"/>
                  </svg>
                </div>
                <h4 className="text-4xl font-heading font-black uppercase mb-4 text-structural">Billing & POS</h4>
                <p className="text-structural font-sans font-semibold text-base max-w-sm mb-6 flex-grow">
                  High-speed point-of-sale terminal functionality including rapid barcode scanning, instant receipt generation, and real-time ledger updates.
                </p>
                <div className="bg-surface border-2 border-structural p-4 font-mono text-xs font-bold text-structural uppercase mt-8">
                  &gt; TERMINAL_READY: TRUE<br/>
                  &gt; SCANNING_MODE: ACTIVE
                </div>
              </div>
            </div>

            {/* Inventory Mgmt */}
            <div className="industrial-panel md:col-span-2 border-structural p-0 flex flex-col">
               <div className="h-4 bg-accent-orange w-full border-b-2 border-structural"></div>
               <div className="p-8 flex-grow">
                  <Box className="w-10 h-10 mb-6 text-accent-orange" />
                  <h4 className="text-2xl font-heading font-black uppercase mb-4 text-structural">Inventory Control</h4>
                  <p className="text-structural font-sans font-semibold text-sm mt-2">
                    Complete module to seamlessly add, update, track, and delete products across multiple organizational warehouses.
                  </p>
               </div>
            </div>

            {/* Invoicing */}
            <div className="industrial-panel p-6 flex flex-col justify-between">
              <div>
                <span className="font-mono text-xs font-bold px-2 py-1 bg-structural text-white mb-4 inline-block">DOC-GEN</span>
                <h4 className="text-lg font-heading font-black uppercase mb-2 text-structural">Automated Invoicing</h4>
              </div>
              <p className="font-sans font-semibold text-xs text-structural mt-4">Dynamic generation of standardized business invoices.</p>
            </div>

            {/* Export/Security */}
            <div className="industrial-panel p-6 bg-white border-structural shadow-[4px_4px_0px_#111111] flex flex-col justify-between">
              <div>
                <span className="font-mono text-xs font-bold px-2 py-1 bg-white text-accent-orange border-2 border-structural mb-4 inline-block">SEC-01</span>
                <h4 className="text-lg font-heading font-black uppercase mb-2 text-structural">Auth & Export</h4>
              </div>
              <p className="text-structural font-sans font-semibold text-xs mt-4">
                Enterprise-grade security powered by Supabase Auth. CSV/Excel schema import/export pipeline.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* CTA SECTION */}
      <section className="py-24 bg-white">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <div className="inline-block border-4 border-structural p-4 mb-8">
            <h2 className="text-4xl md:text-6xl font-heading font-black uppercase">Deploy Engine</h2>
          </div>
          <p className="font-mono text-sm tracking-widest text-structural-light uppercase mb-10 font-bold">
            Initialize the primary operations sequence.
          </p>
          <div className="flex justify-center gap-4">
            <Link to="/auth" className="industrial-button-orange text-lg px-12 py-6 border-4">
              Initialize System
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}
