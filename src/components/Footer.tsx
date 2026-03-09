import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-white industrial-border-t mt-auto">
      <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        
        {/* Main Stamp / Logo Area */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b-2 border-structural pb-12 mb-12">
          <div className="mb-8 md:mb-0">
            <div className="inline-block border-4 border-structural p-2 mb-6">
              <div className="bg-structural text-white font-heading font-black text-4xl uppercase px-4 py-2">
                INVENTORY
              </div>
            </div>
            <p className="font-mono text-xs max-w-sm tracking-widest uppercase font-bold text-structural-light">
              High-frequency logistics management and inventory predictive routing interface.
            </p>
          </div>

          <div className="text-left md:text-right font-mono text-[10px] font-bold tracking-widest text-structural uppercase space-y-1">
            <p>OPERATIONAL STATUS <span className="text-accent-orange ml-2">ONLINE</span></p>
            <p>SYSTEM UPTIME <span className="ml-2">99.98%</span></p>
            <p>LAST DEPLOYMENT <span className="ml-2">08:04:21 UTC</span></p>
          </div>
        </div>

        {/* Directory Links */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <h3 className="font-heading font-black text-sm uppercase tracking-widest mb-6 px-3 py-1 bg-structural text-white inline-block">
              Directory
            </h3>
            <ul className="space-y-4 font-mono text-xs font-bold tracking-widest uppercase">
              <li><Link to="/" className="hover:text-accent-orange hover:pl-2 transition-all">Command Center</Link></li>
              <li><Link to="/features" className="hover:text-accent-orange hover:pl-2 transition-all">Module Specs</Link></li>
              <li><Link to="/auth" className="hover:text-accent-orange hover:pl-2 transition-all">System Auth</Link></li>
            </ul>
          </div>
          
          <div className="col-span-1 lg:col-span-3 lg:text-right flex flex-col justify-end">
            <div className="mt-8 lg:mt-0 font-mono text-xs font-bold uppercase tracking-widest text-structural-light">
              <span className="block border-t-2 border-structural pt-4 w-48 lg:w-full lg:ml-auto">
                &copy; {new Date().getFullYear()} INVENTORY HOLDINGS
              </span>
            </div>
          </div>
        </div>

      </div>
    </footer>
  );
}
