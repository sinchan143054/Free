import { useState } from 'react';
import { Star, X } from 'lucide-react';
import { reviewAPI } from '../services/api';
import { extractErrorMessage } from '../utils/formatters';

export default function ReviewModal({ project, onClose, onSubmitted }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (comment.trim().length < 5) {
      setError('Please write at least 5 characters in your review.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const { data } = await reviewAPI.create({
        projectId: project._id,
        rating,
        comment: comment.trim(),
      });
      onSubmitted(data.review);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="review-modal-title">
      <div className="modal-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h3 id="review-modal-title" style={{ margin: 0 }}>
            Review Freelancer Work
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p style={{ marginTop: 0, color: 'var(--slate-600)', fontSize: '0.9rem' }}>
          Project: <strong>{project.title}</strong>
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Rating</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 4,
                    cursor: 'pointer',
                  }}
                  aria-label={`Rate ${num} stars`}
                >
                  <Star
                    size={26}
                    fill={num <= rating ? '#f59e0b' : 'none'}
                    color={num <= rating ? '#f59e0b' : '#cbd5e1'}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="review-comment">
              Feedback & Review
            </label>
            <textarea
              id="review-comment"
              className="form-control"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share how the freelancer communicated, met deadlines, and delivered quality..."
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
