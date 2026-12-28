import { Link } from 'react-router-dom';
import { BrainCircuit } from 'lucide-react';

export default function Logo({ light = false, onClick }) {
  return (
    <Link to="/" className={`brand ${light ? 'brand-light' : ''}`} onClick={onClick} aria-label="BrainDumpsStore home">
      <span className="brand-mark" aria-hidden="true">
        <BrainCircuit size={22} strokeWidth={2.2} />
      </span>
      <span className="brand-text">
        Brain<span>Dumps</span>Store
      </span>
    </Link>
  );
}
