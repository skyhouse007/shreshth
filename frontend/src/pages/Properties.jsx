import { useEffect, useState } from 'react';
import SEO from '../components/SEO.jsx';
import StaticProjectCard from '../components/StaticProjectCard.jsx';
import { api } from '../api/client.js';
import { mergePortfolioProjects } from '../utils/mergePortfolioProjects.js';

export default function Properties() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const { data } = await api.get('/site-projects');
        if (!cancelled) {
          setItems(mergePortfolioProjects(data.items || []));
          setLoadError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setItems([]);
          setLoadError(
            err?.message ||
              'Could not load projects. Start the backend (port 5000) and refresh, or check VITE_API_URL.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  return (
    <>
      <SEO
        title="Projects"
        description="Shreshth Properties developments across India — upcoming and active projects with maps and inquiry."
      />
      <div className="mx-auto max-w-6xl px-4 py-12 md:px-6 lg:px-8">
        <h1 className="heading-dlf font-display text-4xl font-semibold text-neutral-900 dark:text-white">Projects</h1>
        <p className="mt-2 max-w-2xl text-neutral-600 dark:text-neutral-400">
          Explore the portfolio — developments with location context, an amenity gallery, and a short inquiry path.
        </p>

        {loading ? (
          <p className="mt-12 text-neutral-500 dark:text-neutral-400">Loading projects…</p>
        ) : null}

        {!loading && loadError ? (
          <div className="mt-12 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
            <p>{loadError}</p>
            <button
              type="button"
              className="mt-3 text-sm font-semibold text-gold underline-offset-2 hover:underline"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              Try again
            </button>
          </div>
        ) : null}

        {!loading && !loadError && items.length === 0 ? (
          <p className="mt-12 text-neutral-500 dark:text-neutral-400">
            No published projects yet. Add them in Admin → Portfolio.
          </p>
        ) : null}

        {!loading && items.length > 0 ? (
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p, i) => (
              <StaticProjectCard key={p.slug} project={p} index={i} />
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}
