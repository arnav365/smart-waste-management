import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  // Dynamic header title based on route prefix
  let portalTitle = 'Intelligent Operations Dashboard';
  const path = location.pathname;

  if (path === '/dashboard') portalTitle = 'Municipal Overview Dashboard';
  else if (path.startsWith('/report') || path === '/waste-reporting') portalTitle = 'Waste Grievance Reporting';
  else if (path.startsWith('/map') || path === '/live-map') portalTitle = 'Live Sensor Map & Telemetry';
  else if (path.startsWith('/reports') || path === '/my-reports') portalTitle = 'My Reports & Grievance Registry';
  else if (path.startsWith('/worker-dashboard')) portalTitle = 'Collection Crew Fleet Operations';
  else if (path.startsWith('/admin-dashboard')) portalTitle = 'Municipal Administration Console';
  else if (path.startsWith('/profile-settings') || path === '/settings') portalTitle = 'User Profile & Settings';
  else if (path.startsWith('/resident')) portalTitle = 'Resident Waste Services Portal';
  else if (path.startsWith('/worker')) portalTitle = 'Field Collection Operations';
  else if (path.startsWith('/admin')) portalTitle = 'Municipal Command & Administration';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <Navbar
          title={portalTitle}
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
