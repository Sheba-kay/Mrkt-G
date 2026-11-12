export function formatCurrency(amountUGX: number, currency: 'UGX' | 'USD' = 'UGX', compact: boolean = false): string {
  if (currency === 'USD') {
    const usd = Math.round(amountUGX / 3800);
    if (compact) {
      if (usd >= 1000) return `$${(usd / 1000).toFixed(1)}k`;
      return `$${usd}`;
    }
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(usd);
  }

  // UGX
  if (compact) {
    if (amountUGX >= 1000000) {
      return `${(amountUGX / 1000000).toFixed(1)}M UGX`;
    }
    if (amountUGX >= 1000) {
      return `${(amountUGX / 1000).toFixed(0)}k UGX`;
    }
    return `${amountUGX} UGX`;
  }

  return `UGX ${new Intl.NumberFormat('en-UG').format(amountUGX)}`;
}

export function formatAge(years: number, months?: number): string {
  if (years === 0 && months) {
    return `${months} ${months === 1 ? 'Month' : 'Months'}`;
  }
  if (years === 0) return 'Under 1 year';
  if (months && months > 0) {
    return `${years}y ${months}m`;
  }
  return `${years} ${years === 1 ? 'Year' : 'Years'}`;
}

export function formatRelativeTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  } catch {
    return 'Recently';
  }
}
