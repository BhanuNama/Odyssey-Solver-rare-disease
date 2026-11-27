import { Trophy } from 'lucide-react';
import RankingCard from './RankingCard';

export default function RankingList({ ranking }) {
  if (!ranking || ranking.length === 0) return null;

  return (
    <div className="paper-sheet anim-sheet">
      <div className="paper-sheet-header">
        <div className="flex items-center gap-sm">
          <Trophy size={17} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '0.98rem' }}>
            Calibrated <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.1rem' }}>Differential Dossier</span>
          </span>
        </div>
        <span className="tag-pill tag-cobalt">
          Top {ranking.length} Candidates
        </span>
      </div>

      <div className="paper-sheet-body stagger-rows flex flex-col gap-md">
        {ranking.map((disease, idx) => (
          <RankingCard key={disease.id} disease={disease} rank={idx + 1} />
        ))}
      </div>
    </div>
  );
}
