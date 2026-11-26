const monthKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const parseCreatedAt = value => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const displayLocation = value => {
  const cleaned = String(value || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return "Unknown";
  return cleaned.replace(/\b\w/g, letter => letter.toUpperCase());
};

export const buildCustomerAnalytics = (customers, monthCount = 12, now = new Date()) => {
  const range = Math.max(1, Number(monthCount) || 12);
  const start = new Date(now.getFullYear(), now.getMonth() - range + 1, 1);
  const months = Array.from({ length: range }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth() + index, 1);
    return {
      key: monthKey(date),
      label: date.toLocaleDateString("en-IN", { month: "short" }),
      count: 0,
    };
  });
  const monthByKey = new Map(months.map(point => [point.key, point]));
  const locations = new Map();
  let totalRegistrations = 0;
  let activeCustomers = 0;

  for (const customer of customers || []) {
    const createdAt = parseCreatedAt(customer?.createdAt);
    if (!createdAt || createdAt < start || createdAt > now) continue;
    const month = monthByKey.get(monthKey(createdAt));
    if (month) {
      month.count += 1;
      totalRegistrations += 1;
    }
    if (customer?.isActive ?? customer?.active) {
      const location = displayLocation(customer?.state ?? customer?.stateCode);
      const key = location.toLocaleLowerCase("en-IN");
      const current = locations.get(key) || { location, count: 0 };
      current.count += 1;
      locations.set(key, current);
      activeCustomers += 1;
    }
  }

  return {
    monthlyRegistrations: months,
    activeByLocation: [...locations.values()].sort((a, b) => b.count - a.count || a.location.localeCompare(b.location)),
    totalRegistrations,
    activeCustomers,
    rangeStart: start,
    rangeEnd: now,
  };
};
