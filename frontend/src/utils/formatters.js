export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(name) {
  if (!name) return 'U';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getStatusBadgeClass(status) {
  const map = {
    Draft: 'badge-pending',
    Open: 'badge-open',
    Assigned: 'badge-assigned',
    'Contract Confirmed': 'badge-accent',
    'In Progress': 'badge-in-progress',
    'Milestone Submitted': 'badge-review',
    'Submitted for Review': 'badge-review',
    'Revision Requested': 'badge-warning',
    Completed: 'badge-completed',
    Cancelled: 'badge-cancelled',
    Disputed: 'badge-danger',
    pending: 'badge-pending',
    accepted: 'badge-accepted',
    rejected: 'badge-rejected',
    withdrawn: 'badge-withdrawn',
    published: 'badge-success',
    draft: 'badge-pending',
    paused: 'badge-warning',
    removed: 'badge-danger',
  };
  return `badge ${map[status] || 'badge-info'}`;
}

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  return err?.response?.data?.message || err?.message || fallback;
}
