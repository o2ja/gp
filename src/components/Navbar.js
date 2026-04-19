// src/components/Navbar.js
import { useState, useEffect } from 'react';
import { shopInfo } from '../data/shopData';
import { useCart } from '../context/CartContext';
import styles from './Navbar.module.css';

const LINKS = [
  { label: 'Home',    href: '#home' },
  { label: 'Menu',    href: '#menu' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'About',   href: '#about' },
  { label: 'Careers', href: '#careers' },
  { label: 'Contact', href: '#contact' },
];

export default function Navbar({ onCartOpen }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { totalItems } = useCart();
  const [bounce, setBounce] = useState(false);

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 48);
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);

  /* Bounce badge when cart count increases */
  useEffect(() => {
    if (totalItems > 0) {
      setBounce(true);
      const t = setTimeout(() => setBounce(false), 500);
      return () => clearTimeout(t);
    }
  }, [totalItems]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);

  return (
    <>
      <header className={`${styles.header} ${scrolled ? styles.scrolled : ''}`}>
        <div className={styles.inner}>
          {/* Logo */}
         <a href="#home" className={styles.logo} aria-label="Faculty Coffee home">
  <img
    src="/images/logo.jpg"
    alt="Faculty Coffee"
    className={styles.logoImg}
  />
</a>


          {/* Desktop nav */}
          <nav aria-label="Main navigation">
            <ul className={styles.navLinks}>
              {LINKS.map(({ label, href }) => (
                <li key={label}><a href={href} className={styles.navLink}>{label}</a></li>
              ))}
            </ul>
          </nav>

          {/* Cart + Hamburger */}
          <div className={styles.navRight}>
            <button
              className={`${styles.cartBtn} ${scrolled ? styles.cartBtnScrolled : ''}`}
              onClick={onCartOpen}
              aria-label={`Open cart, ${totalItems} items`}
            >
              <i className="fas fa-shopping-bag" />
              {totalItems > 0 && (
                <span className={`${styles.cartBadge} ${bounce ? styles.cartBadgeBounce : ''}`}>
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </button>

            {/* Hamburger */}
            <button
              className={`${styles.burger} ${open ? styles.open : ''}`}
              onClick={() => setOpen(v => !v)}
              aria-label="Toggle menu"
              aria-expanded={open}
            >
              <span /><span /><span />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile overlay */}
      <div className={`${styles.mobile} ${open ? styles.mobileOpen : ''}`} role="dialog" aria-label="Navigation">
        <button className={styles.mobileClose} onClick={() => setOpen(false)} aria-label="Close menu">
          <i className="fas fa-times" />
        </button>
        <nav>
          {LINKS.map(({ label, href }) => (
            <a key={label} href={href} className={styles.mobileLink} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
          <button
            className={styles.mobileCartLink}
            onClick={() => { setOpen(false); onCartOpen(); }}
          >
            <i className="fas fa-shopping-bag" />
            My Order
            {totalItems > 0 && <span className={styles.mobileBadge}>{totalItems}</span>}
          </button>
        </nav>
        <a href={shopInfo.instagram} className={styles.mobileInsta} target="_blank" rel="noopener noreferrer">
          <i className="fab fa-instagram" /> {shopInfo.instagramHandle}
        </a>
      </div>
    </>
  );
}
