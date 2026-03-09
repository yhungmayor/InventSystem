// src/pages/AccessDenied.tsx
import { ShieldOff } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
      <ShieldOff size={40} className="text-red-400" />
      <h1 className="font-mono text-2xl font-black uppercase tracking-widest">Access Denied</h1>
      <p className="font-mono text-xs text-gray-500">
        You don't have permission to view this page. Contact your administrator to request access.
      </p>
      <Link
        to="/dashboard"
        className="font-mono text-xs text-accent-orange underline uppercase tracking-widest"
      >
        Return to Dashboard
      </Link>
    </div>
  )
}
