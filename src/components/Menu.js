// src/components/Menu.js
import { useState, useEffect } from 'react';
import { menuCategories, featuredItems } from '../data/shopData';
import { useReveal } from '../hooks/useReveal';
import { useCart } from '../context/CartContext';
import supabase from './supabaseClient';
import styles from './Menu.module.css';

function Tags({ tags = [] }) {
  return (
    <div className={styles.tags}>
      {tags.includes('vegan')      && <span className="tag-vegan"><i className="fas fa-leaf" /> Vegan</span>}
      {tags.includes('vegetarian') && <span className="tag-veg"><i className="fas fa-seedling" /> Veggie</span>}
      {tags.includes('seasonal')   && <span className={styles.tagSeasonal}><i className="fas fa-star" /> Seasonal</span>}
    </div>
  );
}

function parsePrice(str) {
  return parseFloat(str.replace(/[^0-9.]/g, '')) || 0;
}

export default function Menu() {
  const [headerRef, headerVis] = useReveal();
  const [featRef,   featVis]   = useReveal();
  const [fullRef,   fullVis]   = useReveal();
  const [activeTab, setActiveTab] = useState(menuCategories[0].id);
  const { addItem } = useCart();

  // ── Supabase ──────────────────────────────────────────────
  const [dbItems, setDbItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchMenu() {
      const { data, error } = await supabase
        .from('menu_items')
        .select()
        .eq('available', true);
      if (error) console.error('Menu fetch error:', error);
      if (data) setDbItems(data);
      setLoading(false);
    }
    fetchMenu();
  }, []);

  // Map Supabase rows → shape the component expects
  const activeCatItems = dbItems
    .filter(item => item.category === activeTab)
    .map(item => ({
      id:    item.id,
      name:  item.name,
      desc:  item.description,
      price: `£${Number(item.price).toFixed(2)}`,
      tags:  [],
    }));

  // Fall back to static data if Supabase has nothing for this tab yet
  const activeCat  = menuCategories.find(c => c.id === activeTab);
  const itemsToShow = activeCatItems.length > 0 ? activeCatItems : (activeCat?.items || []);
  // ─────────────────────────────────────────────────────────

  function handleAddItem(item) {
    addItem({
      id:       `menu-${item.id}`,
      name:     item.name,
      price:    item.price,
      priceNum: parsePrice(item.price),
    });
  }

  return (
    <section className={styles.menu} id="menu">
      <div ref={headerRef} className={`section-wrap ${styles.header} reveal ${headerVis ? 'vis' : ''}`}>
        <div className="label">What We Serve</div>
        <div className="divider" />
        <h2 className="h2" style={{ color: 'var(--white)' }}>Our Menu</h2>
        <p className={styles.headerSub}>
          Sourced carefully, brewed with intention. Our menu changes with the seasons — ask the team what's new.
        </p>
      </div>

      {/* Featured cards — kept from static data */}
      <div ref={featRef} className={`section-wrap ${styles.featuredGrid} reveal ${featVis ? 'vis' : ''}`}>
        {featuredItems.map((item, i) => (
          <FeaturedCard key={item.id} item={item} delay={i * 80} onAdd={() => addItem({
            id:       `feat-${item.id}`,
            name:     item.name,
            price:    item.price,
            priceNum: parsePrice(item.price),
          })} />
        ))}
      </div>

      {/* Full menu by category */}
      <div ref={fullRef} className={`section-wrap ${styles.fullMenu} reveal ${fullVis ? 'vis' : ''}`}>
        <div className={styles.tabBar}>
          {menuCategories.map(cat => (
            <button
              key={cat.id}
              className={`${styles.tab} ${activeTab === cat.id ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(cat.id)}
            >
              <i className={`fas ${cat.icon}`} /> {cat.label}
            </button>
          ))}
        </div>

        <div className={styles.itemList}>
          {loading ? (
            <p style={{ color: 'var(--white)', opacity: 0.6, padding: '2rem 0' }}>Loading menu…</p>
          ) : itemsToShow.map((item, i) => (
            <div key={item.id} className={styles.item} style={{ animationDelay: `${i * 40}ms` }}>
              <div className={styles.itemLeft}>
                <div className={styles.itemName}>{item.name}</div>
                <div className={styles.itemDesc}>{item.desc}</div>
                <Tags tags={item.tags} />
              </div>
              <div className={styles.itemRight}>
                <div className={styles.itemPrice}>{item.price}</div>
                <AddCartBtn onClick={() => handleAddItem(item)} />
              </div>
            </div>
          ))}
        </div>

        <div className={styles.menuNote}>
          <i className="fas fa-info-circle" />
          We work with seasonal produce — items may vary. Ask our team for today's specials.
        </div>
      </div>
    </section>
  );
}

function AddCartBtn({ onClick }) {
  const [added, setAdded] = useState(false);
  function handleClick() {
    onClick();
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  }
  return (
    <button
      className={`${styles.addBtn} ${added ? styles.addBtnAdded : ''}`}
      onClick={handleClick}
      aria-label="Add to cart"
    >
      {added ? <><i className="fas fa-check" /> Added</> : <><i className="fas fa-plus" /> Add</>}
    </button>
  );
}

function FeaturedCard({ item, onAdd }) {
  const [added, setAdded] = useState(false);
  function handleAdd() {
    onAdd();
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  }
  return (
    <div className={styles.featCard}>
      <div className={styles.featImg}>
        <img src={item.image} alt={item.name} loading="lazy" />
        <div className={styles.featImgOverlay} />
        <span className={styles.featBadge}>{item.tag}</span>
        {item.vegan && <span className="tag-vegan" style={{ position:'absolute', bottom:'1rem', left:'1rem', zIndex:2 }}><i className="fas fa-leaf" /> Vegan</span>}
      </div>
      <div className={styles.featBody}>
        <div className={styles.featCat}>{item.category}</div>
        <h3 className={styles.featName}>{item.name}</h3>
        <p className={styles.featDesc}>{item.desc}</p>
        <div className={styles.featFooter}>
          <div className={styles.featPrice}>{item.price}</div>
          <button
            className={`${styles.featAddBtn} ${added ? styles.featAddBtnAdded : ''}`}
            onClick={handleAdd}
          >
            {added ? <><i className="fas fa-check" /> Added</> : <><i className="fas fa-shopping-bag" /> Add to Order</>}
          </button>
        </div>
      </div>
    </div>
  );
}
