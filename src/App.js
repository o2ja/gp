// src/App.js  —  Updated with React Router + Admin Dashboard
// ✅ Public website is UNCHANGED
// ✅ Admin dashboard accessible at /admin/* routes only

import { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import './styles/global.css';

// Public website imports (unchanged)
import { CartProvider }   from './context/CartContext';
import Navbar             from './components/Navbar';
import Hero               from './components/Hero';
import Menu               from './components/Menu';
import Gallery            from './components/Gallery';
import About              from './components/About';
import Careers            from './components/Careers';
import Contact            from './components/Contact';
import Footer             from './components/Footer';
import Chatbot            from './components/Chatbot';
import Cart               from './components/Cart';
import Checkout           from './components/Checkout';
import LoadingScreen      from './components/LoadingScreen';
import supabase           from './components/supabaseClient';

// Admin imports
import { AdminProvider }  from './admin/AdminContext';
import AdminRoute         from './admin/AdminRoute';
import AdminLogin         from './admin/AdminLogin';
import AdminLayout        from './admin/AdminLayout';
import Dashboard          from './admin/pages/Dashboard';
import Orders             from './admin/pages/Orders';
import Products           from './admin/pages/Products';
import Analytics          from './admin/pages/Analytics';
import Inventory          from './admin/pages/Inventory';
import Offers             from './admin/pages/Offers';
import AIAssistant        from './admin/pages/AIAssistant';

let LenisClass = null;
try { LenisClass = require('@studio-freight/lenis').default; } catch (_) {}

// ── Public website component (unchanged) ─────────────────────
function PublicSite() {
  const [cartOpen,     setCartOpen]     = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [loaded,       setLoaded]       = useState(false);

  const dotRef   = useRef(null);
  const ringRef  = useRef(null);
  const mousePos = useRef({ x: 0, y: 0 });
  const ringPos  = useRef({ x: 0, y: 0 });
  const rafId    = useRef(null);

  useEffect(() => {
    if (!LenisClass) return;
    const lenis = new LenisClass({ duration: 1.25, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, wheelMultiplier: 0.9 });
    function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
    requestAnimationFrame(raf);
    return () => lenis.destroy();
  }, []);

  useEffect(() => {
    const bar = document.getElementById('scroll-progress');
    if (!bar) return;
    function onScroll() {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (docHeight > 0 ? (scrollTop / docHeight) * 100 : 0) + '%';
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const dotEl  = dotRef.current;
    const ringEl = ringRef.current;
    if (!dotEl || !ringEl) return;
    function onMouseMove(e) {
      mousePos.current.x = e.clientX; mousePos.current.y = e.clientY;
      dotEl.style.left = e.clientX + 'px'; dotEl.style.top = e.clientY + 'px';
    }
    function animateRing() {
      const p = ringPos.current, m = mousePos.current;
      p.x += (m.x - p.x) * 0.14; p.y += (m.y - p.y) * 0.14;
      ringEl.style.left = p.x + 'px'; ringEl.style.top = p.y + 'px';
      rafId.current = requestAnimationFrame(animateRing);
    }
    rafId.current = requestAnimationFrame(animateRing);
    function onMouseOver(e)  { if (e.target.closest('a,button,[role="button"],.btn,input,textarea,select,label')) document.body.classList.add('cursor-hover'); }
    function onMouseOut(e)   { if (e.target.closest('a,button,[role="button"],.btn,input,textarea,select,label')) document.body.classList.remove('cursor-hover'); }
    function onMouseDown()   { document.body.classList.add('cursor-click'); }
    function onMouseUp()     { document.body.classList.remove('cursor-click'); }
    function onMouseLeave()  { dotEl.style.opacity = '0'; ringEl.style.opacity = '0'; }
    function onMouseEnter()  { dotEl.style.opacity = '1'; ringEl.style.opacity = '1'; }
    window.addEventListener('mousemove',  onMouseMove);
    window.addEventListener('mouseover',  onMouseOver);
    window.addEventListener('mouseout',   onMouseOut);
    window.addEventListener('mousedown',  onMouseDown);
    window.addEventListener('mouseup',    onMouseUp);
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('mouseenter', onMouseEnter);
    return () => {
      cancelAnimationFrame(rafId.current);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseover', onMouseOver);
      window.removeEventListener('mouseout',  onMouseOut);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup',   onMouseUp);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('mouseenter', onMouseEnter);
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const btns = document.querySelectorAll('.btn');
    const cleanups = [];
    btns.forEach((btn) => {
      function onMove(e) {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width  / 2)) * 0.22;
        const dy = (e.clientY - (rect.top  + rect.height / 2)) * 0.22;
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
      }
      function onLeave() { btn.style.transform = ''; }
      btn.addEventListener('mousemove',  onMove);
      btn.addEventListener('mouseleave', onLeave);
      cleanups.push(() => { btn.removeEventListener('mousemove', onMove); btn.removeEventListener('mouseleave', onLeave); });
    });
    return () => cleanups.forEach(fn => fn());
  }, [loaded]);

  return (
    <CartProvider>
      <LoadingScreen onComplete={() => setLoaded(true)} />
      <div id="scroll-progress" />
      <div id="cursor-dot"  ref={dotRef}  />
      <div id="cursor-ring" ref={ringRef} />
      <Navbar onCartOpen={() => { setCartOpen(true); setCheckoutOpen(false); }} />
      <main>
        <Hero />
        <Menu />
        <Gallery />
        <About />
        <Careers />
        <Contact />
      </main>
      <Footer />
      <Chatbot />
      {cartOpen     && <Cart     onClose={() => setCartOpen(false)} onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }} />}
      {checkoutOpen && <Checkout onClose={() => { setCartOpen(false); setCheckoutOpen(false); }} onBack={() => { setCheckoutOpen(false); setCartOpen(true); }} />}
    </CartProvider>
  );
}

// ── Root app with router ──────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <AdminProvider>
        <Routes>
          {/* ── Public website ── */}
          <Route path="/" element={<PublicSite />} />

          {/* ── Admin auth ── */}
          <Route path="/admin/login" element={<AdminLogin />} />

          {/* ── Protected admin dashboard ── */}
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminLayout />
              </AdminRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="dashboard"  element={<Dashboard />} />
            <Route path="orders"     element={<Orders />} />
            <Route path="products"   element={<Products />} />
            <Route path="analytics"  element={<Analytics />} />
            <Route path="inventory"  element={<Inventory />} />
            <Route path="offers"     element={<Offers />} />
            <Route path="ai"         element={<AIAssistant />} />
          </Route>

          {/* 404 fallback → public site */}
          <Route path="*" element={<PublicSite />} />
        </Routes>
      </AdminProvider>
    </BrowserRouter>
  );
}
