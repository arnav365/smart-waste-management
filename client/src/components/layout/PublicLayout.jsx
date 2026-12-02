import React, { useState } from 'react';
import { Outlet, Link, NavLink } from 'react-router-dom';
import { Trash2, Menu, X, Activity, ArrowRight } from 'lucide-react';
import Footer from './Footer';

export default function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-emerald-500 selection:text-slate-950">
      {/* Public Top Navbar */}
      <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 text-white font-bold tracking-tight">
            <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base leading-tight">SmartWaste</span>
              <span className="text-2xs font-normal text-slate-400 uppercase tracking-widest">
                Intelligent Municipal Ops
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                isActive ? 'text-emerald-400 font-semibold' : 'hover:text-white transition-colors'
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                isActive ? 'text-emerald-400 font-semibold' : 'hover:text-white transition-colors'
              }
            >
              About
            </NavLink>
            <NavLink
              to="/resident"
              className="hover:text-white transition-colors text-slate-400"
            >
              Resident Portal
            </NavLink>
            <NavLink
              to="/admin"
              className="hover:text-white transition-colors text-slate-400"
            >
              Admin Console
            </NavLink>
            <NavLink
              to="/status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-slate-800 text-slate-300 border border-slate-700 hover:border-emerald-500/40 transition-colors"
            >
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              Diagnostics
            </NavLink>
          </nav>

          {/* Auth Action Buttons */}
          <div className="hidden md:flex items-center gap-3">
            <Link
              to="/login"
              className="px-3.5 py-1.5 text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-colors cursor-pointer"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 md:hidden cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-800 bg-slate-900 px-4 pt-3 pb-6 space-y-3">
            <NavLink
              to="/"
              end
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm text-slate-300 hover:text-white"
            >
              Home
            </NavLink>
            <NavLink
              to="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm text-slate-300 hover:text-white"
            >
              About
            </NavLink>
            <NavLink
              to="/resident"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm text-slate-300 hover:text-white"
            >
              Resident Portal
            </NavLink>
            <NavLink
              to="/worker"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm text-slate-300 hover:text-white"
            >
              Collection Crew
            </NavLink>
            <NavLink
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm text-slate-300 hover:text-white"
            >
              Admin Console
            </NavLink>
            <NavLink
              to="/status"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm text-emerald-400 font-semibold"
            >
              System Health &amp; Diagnostics
            </NavLink>

            <div className="pt-3 border-t border-slate-800 flex flex-col gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2 text-sm text-slate-300 hover:text-white border border-slate-700 rounded-lg"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
              >
                Citizen Registration
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Public Body */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Public Footer */}
      <Footer />
    </div>
  );
}
