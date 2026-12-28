import { Link } from 'react-router-dom';
import { ArrowRight, Compass } from 'lucide-react';
import { useFreeQuizPicker } from '../components/FreeQuizPicker.jsx';

export default function NotFoundPage() {
  const openQuizPicker = useFreeQuizPicker();

  return (
    <div className="notfound-page">
      <div className="container">
        <div className="empty-state notfound-card">
          <span className="empty-icon">
            <Compass size={28} />
          </span>
          <span className="eyebrow">Error 404</span>
          <h1>This page took a different exam</h1>
          <p>
            The page you were looking for isn&apos;t part of the BrainDumpsStore catalog. Try the
            homepage, browse all vendors, or jump into a free demo quiz.
          </p>
          <div className="inline-actions">
            <Link to="/" className="btn btn-primary btn-lg">
              Back to Home
            </Link>
            <Link to="/vendors" className="btn btn-outline btn-lg">
              All Vendors
            </Link>
            <button
              type="button"
              className="btn btn-outline btn-lg"
              onClick={() => openQuizPicker()}
            >
              Try a free quiz <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
