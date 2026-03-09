import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { motion } from 'framer-motion'
import { useAuth } from '@/hooks/useAuth'

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false)
  const { isAuthenticated } = useAuth()

  return (
    <nav className="fixed w-full z-50 bg-white/80 backdrop-blur-md industrial-border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex-shrink-0 flex items-center gap-2 group">
              <div className="h-8 w-8 bg-structural text-white flex items-center justify-center font-bold text-xl group-hover:bg-accent-blue transition-colors">
                I
              </div>
              <span className="font-heading font-bold text-xl tracking-tight uppercase">
                Inventory<span className="text-gray-400">.AI</span>
              </span>
            </Link>
          </div>

          {/* Desktop Menu */}
          <div className="hidden md:flex md:items-center space-x-1 font-mono text-sm font-semibold tracking-tight uppercase">
            <Link to="/features" className="px-4 py-2 hover:bg-surface transition-colors">
              Features
            </Link>
            <div className="w-px h-6 bg-gray-200 mx-2" />
            {isAuthenticated ? (
              <Link to="/dashboard" className="ml-2 hover:-translate-y-0.5 transition-transform">
                <span className="industrial-button text-xs py-2 px-4">Dashboard</span>
              </Link>
            ) : (
              <Link to="/auth" className="ml-2 hover:-translate-y-0.5 transition-transform">
                <span className="industrial-button text-xs py-2 px-4">Login</span>
              </Link>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex items-center md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center justify-center p-2 text-structural hover:bg-surface transition-colors"
            >
              <span className="sr-only">Open main menu</span>
              {isOpen ? <X className="block h-6 w-6" /> : <Menu className="block h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <motion.div
        initial={false}
        animate={isOpen ? { height: 'auto', opacity: 1 } : { height: 0, opacity: 0 }}
        className="md:hidden overflow-hidden bg-white industrial-border-b"
      >
        <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3 flex flex-col font-mono text-sm font-bold uppercase">
          <Link to="/features" className="block px-3 py-2 hover:bg-surface transition-colors" onClick={() => setIsOpen(false)}>
            Features
          </Link>
          <div className="px-3 pt-4">
            {isAuthenticated ? (
              <Link to="/dashboard" onClick={() => setIsOpen(false)} className="block w-full text-center industrial-button py-2">
                Dashboard
              </Link>
            ) : (
              <Link to="/auth" onClick={() => setIsOpen(false)} className="block w-full text-center industrial-button py-2">
                Login Central
              </Link>
            )}
          </div>
        </div>
      </motion.div>
    </nav>
  )
}
