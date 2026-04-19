// src/components/Careers.js
import { useState, useEffect } from 'react';
import { useReveal } from '../hooks/useReveal';
import { shopInfo } from '../data/shopData';
import supabase from './supabaseClient';
import styles from './Careers.module.css';

// Fallback icon map if DB row has no icon field
const ICON_MAP = {
  'Barista':           'fa-mug-hot',
  'Kitchen Assistant': 'fa-bread-slice',
  'Front of House':    'fa-users',
};
function getIcon(title) {
  return ICON_MAP[title] || 'fa-briefcase';
}

// Static fallback roles shown while loading or if DB is empty
const FALLBACK_ROLES = [
  { id: 1, icon: 'fa-mug-hot',     title: 'Barista',           type: 'Full-time / Part-time', open: true },
  { id: 2, icon: 'fa-bread-slice', title: 'Kitchen Assistant',  type: 'Part-time',             open: true },
  { id: 3, icon: 'fa-users',       title: 'Front of House',     type: 'Flexible hours',        open: true },
];

export default function Careers() {
  const [headerRef, headerVis] = useReveal();
  const [bodyRef,   bodyVis]   = useReveal();

  // ── Supabase ──────────────────────────────────────────────
  const [roles,   setRoles]   = useState(FALLBACK_ROLES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCareers() {
      const { data, error } = await supabase
        .from('careers')
        .select()
        .eq('open', true);
      if (error) console.error('Careers fetch error:', error);
      if (data && data.length > 0) setRoles(data);
      setLoading(false);
    }
    fetchCareers();
  }, []);
  // ─────────────────────────────────────────────────────────

  const handleApply = () => {
    window.location.href = `mailto:${shopInfo.careersEmail}?subject=Application for Faculty Coffee&body=Hi Faculty Coffee team,%0A%0AI'm interested in joining your team.%0A%0APlease find my CV attached.%0A%0ABest regards,`;
  };

  return (
    <section className={styles.careers} id="careers">
      <div className="section-wrap">
        <div ref={headerRef} className={`${styles.header} reveal ${headerVis ? 'vis' : ''}`}>
          <div className="label">Work With Us</div>
          <div className="divider" />
          <h2 className="h2">Join Our Team</h2>
        </div>

        <div ref={bodyRef} className={`${styles.body} reveal ${bodyVis ? 'vis' : ''}`}>
          <div className={styles.left}>
            <p className={styles.intro}>
              Faculty Coffee is always on the lookout for passionate, people-first individuals
              who care about quality — whether that's in the cup or in the customer experience.
            </p>
            <p className={styles.intro}>
              We're a small, tightly knit team based in the heart of Birmingham. We invest in
              training, nurture growth, and genuinely enjoy what we do. If that sounds like you,
              we'd love to hear from you.
            </p>
            <div className={styles.applyBox}>
              <span className={styles.applyText}>Send your CV to</span>
              <a href={`mailto:${shopInfo.careersEmail}`} className={styles.applyEmail}>
                <i className="fas fa-envelope" /> {shopInfo.careersEmail}
              </a>
              <button className="btn btn-primary" onClick={handleApply} style={{ marginTop: '.5rem' }}>
                <i className="fas fa-paper-plane" /> Apply Now
              </button>
            </div>
          </div>

          <div className={styles.right}>
            <div className={styles.rolesLabel}>Current Areas of Interest</div>

            {loading ? (
              <p style={{ opacity: 0.6 }}>Loading roles…</p>
            ) : roles.map(r => (
              <div key={r.id} className={styles.roleCard}>
                <div className={styles.roleIcon}>
                  <i className={`fas ${r.icon || getIcon(r.title)}`} />
                </div>
                <div>
                  <div className={styles.roleTitle}>{r.title}</div>
                  <div className={styles.roleType}>{r.type}</div>
                </div>
                <button
                  className={styles.roleBtn}
                  onClick={handleApply}
                  aria-label={`Apply for ${r.title}`}
                >
                  <i className="fas fa-arrow-right" />
                </button>
              </div>
            ))}

            <p className={styles.specNote}>
              Don't see a role that fits? Speculative applications are always welcome.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
